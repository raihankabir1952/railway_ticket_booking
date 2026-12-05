
import { ObjectId } from "mongodb";
import { client } from "../../config/db.ts";
import { trainCollection } from "../train/train.model.ts";
import { stationCollection } from "../station/station.model.ts";
import {
    bookingCollection,
    bookingLocksCollection,
    type Booking,
} from "./booking.model.ts";

interface CreateBookingInput {
    passengerId: string;
    trainId: string;
    fromStation: string;
    toStation: string;
    journeyDate: string;
    quantity: number;
}

type CreateBookingResult =
    | { status: "success"; booking: Booking }
    | { status: "invalid-input"; message: string }
    | { status: "train-not-found" }
    | { status: "station-not-found" }
    | { status: "invalid-route" }
    | { status: "not-enough-seats" };



//book a train ticket for a passenger
const createBooking = async (
    input: CreateBookingInput,
): Promise<CreateBookingResult> => {
    await expirePendingBookings();
    
    const {
        passengerId,
        trainId,
        fromStation,
        toStation,
        journeyDate,
        quantity,
    } = input;

    if (
        !passengerId ||
        !/^[a-f\d]{24}$/i.test(trainId) ||
        !fromStation?.trim() ||
        !toStation?.trim() ||
        fromStation.trim().toLowerCase() === toStation.trim().toLowerCase() ||
        !Number.isSafeInteger(quantity) ||
        quantity <= 0 ||
        !/^\d{4}-\d{2}-\d{2}$/.test(journeyDate) ||
        Number.isNaN(Date.parse(`${journeyDate}T00:00:00Z`)) ||
        new Date(`${journeyDate}T00:00:00Z`)
            .toISOString()
            .slice(0, 10) !== journeyDate
    ) {
        return {
            status: "invalid-input",
            message: "Invalid booking information.",
        };
    }

    const train = await trainCollection.findOne({
        _id: trainId.toLowerCase(),
        status: "ACTIVE",
    });

    if (!train) return { status: "train-not-found" };

    if (quantity > train.capacity) {
        return {
            status: "invalid-input",
            message: "Requested quantity exceeds train capacity.",
        };
    }

    const stations = await stationCollection
        .find({ isActive: true })
        .toArray();

    const normalize = (value: string) => value.trim().toLowerCase();

    const findStation = (value: string) =>
        stations.find(
            (station) =>
                normalize(station.name) === normalize(value) ||
                normalize(station.code) === normalize(value),
        );

    const from = findStation(fromStation);
    const to = findStation(toStation);

    if (!from || !to) {
        return { status: "station-not-found" };
    }

    let fromStopIndex = -1;
    let toStopIndex = -1;
    let farePerTicketMinor = 0;

    if (train.route?.length) {
        const routeStations = train.route.map((stop) => ({
            stop,
            station: stations.find(
                (station) =>
                    station._id.toHexString() === stop.stationId.toHexString(),
            ),
        }));

        fromStopIndex = routeStations.findIndex(
            (item) => item.station?._id.equals(from._id),
        );

        toStopIndex = routeStations.findIndex(
            (item) => item.station?._id.equals(to._id),
        );

        if (
            fromStopIndex < 0 ||
            toStopIndex <= fromStopIndex ||
            routeStations.some((item) => !item.station)
        ) {
            return { status: "invalid-route" };
        }

        for (let index = fromStopIndex + 1; index <= toStopIndex; index++) {
            const stop = routeStations[index]?.stop;

            if (
                !stop ||
                !Number.isSafeInteger(stop.fareFromPreviousMinor) ||
                stop.fareFromPreviousMinor < 0
            ) {
                return { status: "invalid-route" };
            }

            farePerTicketMinor += stop.fareFromPreviousMinor;
        }
    } else {
        if (
            normalize(from.name) !== normalize(train.origin) ||
            normalize(to.name) !== normalize(train.destination)
        ) {
            return { status: "invalid-route" };
        }

        fromStopIndex = 0;
        toStopIndex = 1;
        farePerTicketMinor = train.fare.amountMinor;
    }

    if (
        !Number.isSafeInteger(farePerTicketMinor) ||
        farePerTicketMinor <= 0
    ) {
        return { status: "invalid-route" };
    }

    const totalFareMinor = farePerTicketMinor * quantity;

    if (!Number.isSafeInteger(totalFareMinor)) {
        return {
            status: "invalid-input",
            message: "Booking amount is too large.",
        };
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + 10 * 60 * 1000);

    // Create the lock document before starting the transaction.
    const lockId = `${trainId.toLowerCase()}:${journeyDate}`;

    try {
        await bookingLocksCollection.updateOne(
            { _id: lockId },
            {
                $setOnInsert: {
                    trainId: trainId.toLowerCase(),
                    journeyDate,
                    version: 0,
                },
            },
            { upsert: true },
        );
    } catch (error) {
        if ((error as { code?: number }).code !== 11000) {
            throw error;
        }
    }

    const session = client.startSession();

    try {
        const result = await session.withTransaction(
            async (): Promise<CreateBookingResult> => {
                // Serialize reservations for this train and journey date.
                await bookingLocksCollection.updateOne(
                    { _id: lockId },
                    { $inc: { version: 1 } },
                    { session },
                );

                const existingBookings = await bookingCollection
                    .find(
                        {
                            trainId: trainId.toLowerCase(),
                            journeyDate,
                            fromStopIndex: { $lt: toStopIndex },
                            toStopIndex: { $gt: fromStopIndex },
                            $or: [
                                { status: "CONFIRMED" },
                                {
                                    status: "PENDING_PAYMENT",
                                    expiresAt: { $gt: now },
                                },
                            ],
                        },
                        { session },
                    )
                    .toArray();

                // Check every segment covered by the requested journey.
                for (
                    let segment = fromStopIndex;
                    segment < toStopIndex;
                    segment++
                ) {
                    const bookedSeats = existingBookings.reduce(
                        (total, booking) => {
                            const overlaps =
                                booking.fromStopIndex <= segment &&
                                booking.toStopIndex > segment;

                            return overlaps ? total + booking.quantity : total;
                        },
                        0,
                    );

                    if (bookedSeats + quantity > train.capacity) {
                        return { status: "not-enough-seats" };
                    }
                }

                const booking: Booking = {
                    _id: new ObjectId(),
                    passengerId,
                    trainId: trainId.toLowerCase(),

                    fromStationId: from._id,
                    fromStationName: from.name,
                    fromStopIndex,

                    toStationId: to._id,
                    toStationName: to.name,
                    toStopIndex,

                    journeyDate,
                    quantity,

                    farePerTicketMinor,
                    totalFareMinor,

                    status: "PENDING_PAYMENT",
                    expiresAt,

                    createdAt: now,
                    updatedAt: now,
                };

                await bookingCollection.insertOne(booking, { session });

                return {
                    status: "success",
                    booking,
                };
            },
        );

        return result ?? {
            status: "invalid-input",
            message: "Booking transaction could not be completed.",
        };
    } finally {
        await session.endSession();
    }
};

//check for expired bookings and update their status to "EXPIRED"
const expirePendingBookings = async () => {
    const now = new Date();

    const result = await bookingCollection.updateMany(
        {
            status: "PENDING_PAYMENT",
            expiresAt: { $lte: now },
        },
        {
            $set: {
                status: "EXPIRED",
                updatedAt: now,
            },
        },
    );

    return result.modifiedCount;
};

export default {
    createBooking,
    expirePendingBookings,
};
