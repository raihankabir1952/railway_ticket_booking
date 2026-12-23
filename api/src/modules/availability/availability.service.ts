
import { trainCollection } from "../train/train.model.ts";
import { stationCollection } from "../station/station.model.ts";
import { bookingCollection } from "../booking/booking.model.ts";
import {
    calculateMaxBookedSeats,
    calculateMaxBookedSeatsForCoach,
} from "../booking/booking-capacity.ts";
import { normalizeCoachLabel } from "./coach-inventory.model.ts";
import { resolveEffectiveDateCapacity } from "./coach-inventory.service.ts";

interface GetAvailabilityInput {
    trainId: string;
    fromStation: string;
    toStation: string;
    journeyDate: string;
}

const getAvailability = async (input: GetAvailabilityInput) => {
    const { trainId, fromStation, toStation, journeyDate } = input;

    if (
        !/^[a-f\d]{24}$/i.test(trainId) ||
        !fromStation?.trim() ||
        !toStation?.trim() ||
        !/^\d{4}-\d{2}-\d{2}$/.test(journeyDate)
    ) {
        return {
            status: "invalid-input" as const,
        };
    }

    const train = await trainCollection.findOne({
        _id: trainId.toLowerCase(),
        status: "ACTIVE",
    });

    if (!train) {
        return {
            status: "train-not-found" as const,
        };
    }

    const stations = await stationCollection
        .find({ isActive: true })
        .toArray();

    const normalize = (value: string) => value.trim().toLowerCase();

    const from = stations.find(
        (station) =>
            normalize(station.name) === normalize(fromStation) ||
            normalize(station.code) === normalize(fromStation),
    );

    const to = stations.find(
        (station) =>
            normalize(station.name) === normalize(toStation) ||
            normalize(station.code) === normalize(toStation),
    );

    if (!from || !to) {
        return {
            status: "station-not-found" as const,
        };
    }


    let fromStopIndex = -1;
    let toStopIndex = -1;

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
            return {
                status: "invalid-route" as const,
            };
        }
    } else {
        if (
            normalize(from.name) !== normalize(train.origin) ||
            normalize(to.name) !== normalize(train.destination)
        ) {
            return {
                status: "invalid-route" as const,
            };
        }

        fromStopIndex = 0;
        toStopIndex = 1;
    }

    const now = new Date();

    const bookings = await bookingCollection
        .find({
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
        })
        .toArray();

    const maxBookedSeats = calculateMaxBookedSeats(
        bookings,
        fromStopIndex,
        toStopIndex,
        now,
    );

    const effectiveCapacity = await resolveEffectiveDateCapacity(
        train,
        journeyDate,
    );

    const availableSeats = Math.max(
        0,
        effectiveCapacity.totalCapacity - maxBookedSeats,
    );

    const coaches = effectiveCapacity.coaches.map((coach) => {
        const key = normalizeCoachLabel(coach.label);
        const coachBookedSeats = calculateMaxBookedSeatsForCoach(
            bookings,
            key,
            fromStopIndex,
            toStopIndex,
            now,
        );

        return {
            key,
            label: coach.label,
            capacity: coach.capacity,
            bookedSeats: coachBookedSeats,
            availableSeats: Math.max(0, coach.capacity - coachBookedSeats),
        };
    });

    return {
        status: "success" as const,
        capacity: effectiveCapacity.totalCapacity,
        bookedSeats: maxBookedSeats,
        availableSeats,
        coaches,
        journeyDate,
        fromStation: from.name,
        toStation: to.name,
    };

};

export default {
    getAvailability,
};
