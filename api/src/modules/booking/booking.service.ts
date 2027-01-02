
import { ObjectId, type Filter } from "mongodb";
import { client } from "../../config/db.ts";
import { trainCollection } from "../train/train.model.ts";
import { stationCollection } from "../station/station.model.ts";
import { userCollection } from "../users/user.model.ts";
import { paymentsCollection } from "../payment/payment.model.ts";
import { PAID_UNCONFIRMED_NOTICE } from "../payment/payment.constants.ts";
import { resolveEffectiveDateCapacity } from "../availability/coach-inventory.service.ts";
import { normalizeCoachLabel } from "../availability/coach-inventory.model.ts";
import { validateBookingJourneyDate } from "../../lib/booking-date.ts";
import {
    calculateMaxBookedSeats,
    calculateMaxBookedSeatsForCoach,
} from "./booking-capacity.ts";
import {
    bookingCollection,
    bookingLocksCollection,
    type Booking,
    type BookingStatus,
} from "./booking.model.ts";

interface CreateBookingInput {
    passengerId: string;
    trainId: string;
    fromStation: string;
    toStation: string;
    journeyDate: string;
    quantity: number;
    coachKey?: string;
}

type CreateBookingResult =
    | { status: "success"; booking: Booking }
    | { status: "invalid-input"; message: string }
    | { status: "train-not-found" }
    | { status: "station-not-found" }
    | { status: "invalid-route" }
    | { status: "invalid-coach" }
    | { status: "not-enough-seats" };

//book a train ticket for a passenger
const createBooking = async (
    input: CreateBookingInput,
    referenceDate: Date = new Date(),
): Promise<CreateBookingResult> => {
    const {
        passengerId,
        trainId,
        fromStation,
        toStation,
        journeyDate,
        quantity,
        coachKey,
    } = input;

    const hasInvalidCoachInput =
        coachKey !== undefined &&
        (typeof coachKey !== "string" || coachKey.trim().length === 0);

    if (
        !passengerId ||
        !/^[a-f\d]{24}$/i.test(trainId) ||
        !fromStation?.trim() ||
        !toStation?.trim() ||
        fromStation.trim().toLowerCase() === toStation.trim().toLowerCase() ||
        !Number.isSafeInteger(quantity) ||
        quantity <= 0 ||
        hasInvalidCoachInput
    ) {
        return {
            status: "invalid-input",
            message: "Invalid booking information.",
        };
    }

    const requestedCoachKey =
        typeof coachKey === "string" ? normalizeCoachLabel(coachKey) : null;

    const journeyDateValidation = validateBookingJourneyDate(
        journeyDate,
        referenceDate,
    );

    if (journeyDateValidation.status === "invalid-date") {
        return {
            status: "invalid-input",
            message: "Invalid booking information.",
        };
    }

    if (journeyDateValidation.status === "past") {
        return {
            status: "invalid-input",
            message: "Journey date cannot be in the past.",
        };
    }

    if (journeyDateValidation.status === "beyond-window") {
        return {
            status: "invalid-input",
            message:
                `Journey date must be within the 7-day booking window ` +
                `(${journeyDateValidation.today} through ${journeyDateValidation.maxDate}).`,
        };
    }

    await expirePendingBookings();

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

    const now = referenceDate;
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

                // Re-read the train inside the transaction so coach
                // configuration cannot change between validation and insert.
                const activeTrain = await trainCollection.findOne(
                    {
                        _id: trainId.toLowerCase(),
                        status: "ACTIVE",
                    },
                    { session },
                );

                if (!activeTrain) {
                    return { status: "train-not-found" };
                }

                // Read the date-specific capacity inside the same transaction
                // and lock so inventory changes cannot race with booking.
                const effectiveCapacity = await resolveEffectiveDateCapacity(
                    activeTrain,
                    journeyDate,
                    session,
                );

                let selectedCoachKey: string | null = null;
                let selectedCoachLabel: string | null = null;
                let selectedCoachCapacity: number | null = null;

                if (effectiveCapacity.coaches.length === 0) {
                    // Legacy trains without coach configuration continue to
                    // book against aggregate train capacity only.
                    if (requestedCoachKey) {
                        return { status: "invalid-coach" };
                    }
                } else {
                    if (!requestedCoachKey) {
                        return { status: "invalid-coach" };
                    }

                    const selectedCoach = effectiveCapacity.coaches.find(
                        (coach) =>
                            normalizeCoachLabel(coach.label) ===
                            requestedCoachKey,
                    );

                    if (!selectedCoach) {
                        return { status: "invalid-coach" };
                    }

                    selectedCoachKey = normalizeCoachLabel(
                        selectedCoach.label,
                    );
                    selectedCoachLabel = selectedCoach.label;
                    selectedCoachCapacity = selectedCoach.capacity;
                }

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
                const maxBookedSeats = calculateMaxBookedSeats(
                    existingBookings,
                    fromStopIndex,
                    toStopIndex,
                    now,
                );

                if (
                    maxBookedSeats + quantity >
                    effectiveCapacity.totalCapacity
                ) {
                    return { status: "not-enough-seats" };
                }

                if (
                    selectedCoachKey !== null &&
                    selectedCoachCapacity !== null
                ) {
                    const bookedCoachSeats =
                        calculateMaxBookedSeatsForCoach(
                            existingBookings,
                            selectedCoachKey,
                            fromStopIndex,
                            toStopIndex,
                            now,
                        );

                    if (
                        bookedCoachSeats + quantity >
                        selectedCoachCapacity
                    ) {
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
                    ...(selectedCoachKey !== null &&
                    selectedCoachLabel !== null
                        ? {
                              coachKey: selectedCoachKey,
                              coachLabel: selectedCoachLabel,
                          }
                        : {}),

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

// Get total bookings for an operator's trains
const getOperatorBookingCount = async (
    operatorId: string,
): Promise<number> => {
    const trains = await trainCollection
        .find(
            { operatorId },
            { projection: { _id: 1 } },
        )
        .toArray();

    const trainIds = trains.map((train) => train._id);

    if (trainIds.length === 0) {
        return 0;
    }

    return bookingCollection.countDocuments({
        trainId: { $in: trainIds },
    });
};

export interface OperatorBookingsQuery {
    page: number;
    limit: number;
    search?: string;
    status?: BookingStatus;
}

export interface AdminBookingsQuery {
    page: number;
    limit: number;
    search?: string;
    journeyDate?: string;
    train?: string;
    paymentStatus?: PaymentTransactionStatus | "NOT_INITIATED";
    status?: BookingStatus;
}

type PaymentTransactionStatus =
    | "PENDING"
    | "SUCCEEDED"
    | "FAILED"
    | "CANCELLED"
    | "EXPIRED";

function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Get one page of bookings for an operator's trains, with optional
// server-side search (passenger, train, or station) and status filters.
const getOperatorBookings = async (
    operatorId: string,
    query: OperatorBookingsQuery,
) => {
    const { page, limit, search, status } = query;

    // 1. Find operator's trains (also used for search matching and display)
    const trains = await trainCollection
        .find({ operatorId })
        .toArray();

    const trainIds = trains.map((train) => train._id);

    if (trainIds.length === 0) {
        return { items: [], total: 0 };
    }

    const filter: Filter<Booking> = { trainId: { $in: trainIds } };

    if (status) {
        filter.status = status;
    }

    const trimmedSearch = search?.trim();

    if (trimmedSearch) {
        const pattern = {
            $regex: escapeRegExp(trimmedSearch),
            $options: "i",
        };



        const normalizedSearch = trimmedSearch.toLowerCase();

        const matchingTrainIds = trains
            .filter(
                (train) =>
                    train.name.toLowerCase().includes(normalizedSearch) ||
                    train.number.toLowerCase().includes(normalizedSearch),
            )
            .map((train) => train._id);

        const matchingPassengers = await userCollection
            .find({ name: pattern }, { projection: { _id: 1 } })
            .toArray();

        filter.$or = [
            { fromStationName: pattern },
            { toStationName: pattern },
            { trainId: { $in: matchingTrainIds } },
            {
                passengerId: {
                    $in: matchingPassengers.map((passenger) =>
                        passenger._id.toString(),
                    ),
                },
            },
        ];
    }

    // 2. Find one page of bookings plus the filtered total
    const [total, bookings] = await Promise.all([
        bookingCollection.countDocuments(filter),
        bookingCollection
            .find(filter)
            .sort({ createdAt: -1, _id: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .toArray(),
    ]);

    if (bookings.length === 0) {
        return { items: [], total };
    }

    // 3. Find passengers for the page's bookings
    const passengerIds = [
        ...new Set(bookings.map((booking) => booking.passengerId)),
    ]
        .filter((id) => ObjectId.isValid(id))
        .map((id) => new ObjectId(id));

    const passengers = await userCollection
        .find({ _id: { $in: passengerIds } })
        .toArray();

    // 4. Find payments for the page's bookings
    const bookingIds = bookings.map((booking) => booking._id);

    const payments = await paymentsCollection
        .find({ bookingId: { $in: bookingIds } })
        .sort({ createdAt: -1 })
        .toArray();

    // 5. Create lookup maps
    const passengerMap = new Map(
        passengers.map((passenger) => [
            passenger._id.toString(),
            passenger.name,
        ]),
    );

    const trainMap = new Map(
        trains.map((train) => [
            train._id,
            {
                name: train.name,
                number: train.number,
            },
        ]),
    );

    const paymentMap = new Map<string, (typeof payments)[number]>();

    payments.forEach((payment) => {
        const bookingId = payment.bookingId.toString();

        if (!paymentMap.has(bookingId)) {
            paymentMap.set(bookingId, payment);
        }
    });

    // 6. Return booking details
    return {
        items: bookings.map((booking) => {
            const train = trainMap.get(booking.trainId);
            const payment = paymentMap.get(booking._id.toString());

            return {
                id: booking._id.toString(),
                passengerId: booking.passengerId,
                passengerName:
                    passengerMap.get(booking.passengerId) ??
                    "Unknown Passenger",

                trainName: train?.name ?? "Unknown Train",
                trainNumber: train?.number ?? "N/A",

                fromStation: booking.fromStationName,
                toStation: booking.toStationName,

                journeyDate: booking.journeyDate,
                quantity: booking.quantity,

                totalFareMinor: booking.totalFareMinor,

                bookingStatus: booking.status,
                paymentStatus: payment?.status ?? "NOT_INITIATED",

                createdAt: booking.createdAt,
            };
        }),
        total,
    };
};

/**
 * Admin booking history. Searches and filters happen in MongoDB where
 * possible; payment-status filtering uses the latest payment per booking,
 * matching passenger history semantics.
 */
const getAdminBookings = async (query: AdminBookingsQuery) => {
    const {
        page,
        limit,
        search,
        journeyDate,
        train,
        paymentStatus,
        status,
    } = query;
    const filter: Filter<Booking> = {};

    if (journeyDate) filter.journeyDate = journeyDate;
    if (train) {
        const pattern = {
            $regex: escapeRegExp(train),
            $options: "i",
        };
        const matchingTrains = await trainCollection
            .find({
                $or: [{ name: pattern }, { number: pattern }],
            }, { projection: { _id: 1 } })
            .toArray();
        filter.trainId = {
            $in: matchingTrains.map((matchingTrain) =>
                matchingTrain._id,
            ),
        };
    }
    if (status) filter.status = status;

    const trimmedSearch = search?.trim();

    if (trimmedSearch) {
        const pattern = {
            $regex: escapeRegExp(trimmedSearch),
            $options: "i",
        };
        const matchingUsers = await userCollection
            .find({
                $or: [{ name: pattern }, { email: pattern }],
            }, { projection: { _id: 1 } })
            .toArray();
        const matchingPassengerIds = matchingUsers.map((user) =>
            user._id.toString(),
        );
        const bookingIdSearch = ObjectId.isValid(trimmedSearch)
            ? new ObjectId(trimmedSearch)
            : null;
        const or: Filter<Booking>[] = [
            { passengerId: { $in: matchingPassengerIds } },
        ];

        if (bookingIdSearch) or.push({ _id: bookingIdSearch });
        filter.$or = or;
    }

    let matchingBookings = await bookingCollection.find(filter).toArray();

    if (paymentStatus) {
        const bookingIds = matchingBookings.map((booking) => booking._id);
        const payments = bookingIds.length
            ? await paymentsCollection
                  .find({ bookingId: { $in: bookingIds } })
                  .sort({ createdAt: -1, _id: -1 })
                  .toArray()
            : [];
        const latestPaymentByBooking = new Map<
            string,
            (typeof payments)[number]
        >();

        for (const payment of payments) {
            const bookingId = payment.bookingId.toString();
            if (!latestPaymentByBooking.has(bookingId)) {
                latestPaymentByBooking.set(bookingId, payment);
            }
        }

        matchingBookings = matchingBookings.filter((booking) => {
            const latest = latestPaymentByBooking.get(
                booking._id.toString(),
            );
            return (latest?.status ?? "NOT_INITIATED") === paymentStatus;
        });
    }

    const total = matchingBookings.length;
    const pageBookings = matchingBookings
        .sort(
            (left, right) =>
                right.createdAt.getTime() - left.createdAt.getTime() ||
                right._id.toHexString().localeCompare(left._id.toHexString()),
        )
        .slice((page - 1) * limit, page * limit);

    if (pageBookings.length === 0) {
        return { items: [], total };
    }

    const passengerIds = [
        ...new Set(pageBookings.map((booking) => booking.passengerId)),
    ].filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id));
    const trainIds = [
        ...new Set(pageBookings.map((booking) => booking.trainId)),
    ];
    const pageBookingIds = pageBookings.map((booking) => booking._id);
    const [passengers, trains, payments] = await Promise.all([
        passengerIds.length
            ? userCollection
                  .find({ _id: { $in: passengerIds } })
                  .toArray()
            : Promise.resolve([]),
        trainCollection.find({ _id: { $in: trainIds } }).toArray(),
        paymentsCollection
            .find({ bookingId: { $in: pageBookingIds } })
            .sort({ createdAt: -1, _id: -1 })
            .toArray(),
    ]);
    const passengerMap = new Map(
        passengers.map((passenger) => [
            passenger._id.toString(),
            {
                name: passenger.name,
                email: passenger.email,
            },
        ]),
    );
    const trainMap = new Map(trains.map((train) => [train._id, train]));
    const paymentMap = new Map<string, (typeof payments)[number]>();

    for (const payment of payments) {
        const bookingId = payment.bookingId.toString();
        if (!paymentMap.has(bookingId)) {
            paymentMap.set(bookingId, payment);
        }
    }

    return {
        items: pageBookings.map((booking) => {
            const passenger = passengerMap.get(booking.passengerId);
            const train = trainMap.get(booking.trainId);
            const payment = paymentMap.get(booking._id.toString());
            const route = train?.route;
            const boardingStop = route?.[booking.fromStopIndex];
            const destinationStop = route?.[booking.toStopIndex];
            const departureTime =
                boardingStop?.departureTime?.trim() ||
                train?.departureTime?.trim() ||
                null;
            const arrivalTime =
                destinationStop?.arrivalTime?.trim() ||
                train?.arrivalTime?.trim() ||
                null;

            return {
                id: booking._id.toString(),
                passengerId: booking.passengerId,
                passengerName: passenger?.name ?? "Unknown Passenger",
                passengerEmail: passenger?.email ?? "Unknown",
                trainName: train?.name ?? "Unknown Train",
                trainNumber: train?.number ?? "N/A",
                departureStation: booking.fromStationName,
                arrivalStation: booking.toStationName,
                journeyDate: booking.journeyDate,
                departureTime,
                arrivalTime,
                coach: booking.coachLabel ?? null,
                seatNumbers: [] as string[],
                ticketPriceMinor: booking.farePerTicketMinor,
                totalAmountMinor: booking.totalFareMinor,
                bookingCreatedAt: booking.createdAt,
                paymentStatus: payment?.status ?? "NOT_INITIATED",
                bookingStatus: booking.status,
            };
        }),
        total,
    };
};

export interface MyBookingsQuery {
    page?: number;
    limit?: number;
    status?: BookingStatus;
    paymentStatus?: "PAID" | "UNPAID";
}

// Get one page of a passenger's bookings (newest first), optionally
// narrowed by booking status and by payment status (based on the latest
// payment recorded for each booking).
const getMyBookingsPage = async (
    passengerId: string,
    query: MyBookingsQuery = {},
) => {
    const { page, limit, status, paymentStatus } = query;

    const filter: Filter<Booking> = { passengerId };

    if (status) {
        filter.status = status;
    }

    if (paymentStatus) {
        const passengerBookings = await bookingCollection
            .find({ passengerId }, { projection: { _id: 1 } })
            .toArray();

        const passengerBookingIds = passengerBookings.map(
            (booking) => booking._id,
        );

        const payments = passengerBookingIds.length
            ? await paymentsCollection
                  .find({ bookingId: { $in: passengerBookingIds } })
                  .sort({ createdAt: -1 })
                  .toArray()
            : [];

        // Payments are sorted newest-first; only the latest payment per
        // booking decides whether the booking counts as paid.
        const seenBookingIds = new Set<string>();
        const paidBookingIds: ObjectId[] = [];

        for (const payment of payments) {
            const bookingId = payment.bookingId.toString();

            if (seenBookingIds.has(bookingId)) continue;
            seenBookingIds.add(bookingId);

            if (payment.status === "SUCCEEDED") {
                paidBookingIds.push(payment.bookingId);
            }
        }

        filter._id =
            paymentStatus === "PAID"
                ? { $in: paidBookingIds }
                : { $nin: paidBookingIds };
    }

    const totalPromise = bookingCollection.countDocuments(filter);

    let cursor = bookingCollection
        .find(filter)
        .sort({ createdAt: -1, _id: -1 });

    if (page !== undefined && limit !== undefined) {
        cursor = cursor.skip((page - 1) * limit).limit(limit);
    }

    const [total, bookings] = await Promise.all([
        totalPromise,
        cursor.toArray(),
    ]);

    if (bookings.length === 0) {
        return { items: [], total };
    }

    const trainIds = [
        ...new Set(bookings.map((booking) => booking.trainId)),
    ];

    const trains = await trainCollection
        .find({ _id: { $in: trainIds } })
        .toArray();

    const bookingIds = bookings.map((booking) => booking._id);

    const payments = await paymentsCollection
        .find({ bookingId: { $in: bookingIds } })
        .sort({ createdAt: -1 })
        .toArray();

    const trainMap = new Map(
        trains.map((train) => [
            train._id,
            {
                name: train.name,
                number: train.number,
            },
        ]),
    );

    const paymentMap = new Map();

    payments.forEach((payment) => {
        const bookingId = payment.bookingId.toString();

        if (!paymentMap.has(bookingId)) {
            paymentMap.set(bookingId, payment);
        }
    });

    return {
        items: bookings.map((booking) => {
            const train = trainMap.get(booking.trainId);
            const payment = paymentMap.get(booking._id.toString());

            return {
                id: booking._id.toString(),
                trainName: train?.name ?? "Unknown Train",
                trainNumber: train?.number ?? "N/A",
                fromStation: booking.fromStationName,
                toStation: booking.toStationName,
                journeyDate: booking.journeyDate,
                quantity: booking.quantity,
                coachKey: booking.coachKey ?? null,
                coachLabel: booking.coachLabel ?? null,
                totalFareMinor: booking.totalFareMinor,
                bookingStatus: booking.status,
                paymentStatus: payment?.status ?? "NOT_INITIATED",
                notice:
                    booking.status === "PAID_UNCONFIRMED"
                        ? PAID_UNCONFIRMED_NOTICE
                        : null,
                createdAt: booking.createdAt,
            };
        }),
        total,
    };
};

// Full booking history for a passenger (used for AI assistant context).
const getMyBookings = async (passengerId: string) => {
    const { items } = await getMyBookingsPage(passengerId);
    return items;
};


export default {
    createBooking,
    expirePendingBookings,
    getOperatorBookingCount,
    getOperatorBookings,
    getAdminBookings,
    getMyBookings,
    getMyBookingsPage,
};
