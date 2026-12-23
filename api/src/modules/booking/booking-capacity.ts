import type { Filter } from "mongodb";
import type { Booking } from "./booking.model.ts";

export interface DateBookingDemand {
  confirmedSeats: number;
  reservedSeats: number;
  occupiedSeats: number;
}

export function getRouteSegmentCount(routeLength?: number): number {
  return Math.max(1, (routeLength ?? 2) - 1);
}

export function activeBookingFilter(now: Date): Filter<Booking> {
  return {
    $or: [
      { status: "CONFIRMED" },
      { status: "PENDING_PAYMENT", expiresAt: { $gt: now } },
    ],
  };
}

function bookingOccupiesSeats(booking: Booking, now: Date): boolean {
  return (
    booking.status === "CONFIRMED" ||
    (booking.status === "PENDING_PAYMENT" && booking.expiresAt > now)
  );
}

// Maximum active seats (confirmed + non-expired pending holds) on any
// segment covered by the requested journey.
export function calculateMaxBookedSeats(
  bookings: Booking[],
  fromStopIndex: number,
  toStopIndex: number,
  now: Date,
): number {
  let maxBookedSeats = 0;

  for (let segment = fromStopIndex; segment < toStopIndex; segment++) {
    const bookedSeats = bookings.reduce((total, booking) => {
      if (!bookingOccupiesSeats(booking, now)) return total;

      const overlaps =
        booking.fromStopIndex <= segment && booking.toStopIndex > segment;

      return overlaps ? total + booking.quantity : total;
    }, 0);

    maxBookedSeats = Math.max(maxBookedSeats, bookedSeats);
  }

  return maxBookedSeats;
}

// A booking belongs to a coach when it was attributed to that coach, or when
// it is a legacy booking with no coach attribution. Unattributed bookings are
// counted conservatively against every coach so unknown seat allocation can
// never cause a coach to be oversold.
export function bookingCountsTowardCoach(
  booking: Pick<Booking, "coachKey">,
  coachKey: string,
): boolean {
  return !booking.coachKey || booking.coachKey === coachKey;
}

// Maximum active seats for one coach on any segment covered by the requested
// journey. Expired holds, other coaches and inactive statuses do not count.
export function calculateMaxBookedSeatsForCoach(
  bookings: Booking[],
  coachKey: string,
  fromStopIndex: number,
  toStopIndex: number,
  now: Date,
): number {
  let maxBookedSeats = 0;

  for (let segment = fromStopIndex; segment < toStopIndex; segment++) {
    const bookedSeats = bookings.reduce((total, booking) => {
      if (!bookingOccupiesSeats(booking, now)) return total;
      if (!bookingCountsTowardCoach(booking, coachKey)) return total;

      const overlaps =
        booking.fromStopIndex <= segment && booking.toStopIndex > segment;

      return overlaps ? total + booking.quantity : total;
    }, 0);

    maxBookedSeats = Math.max(maxBookedSeats, bookedSeats);
  }

  return maxBookedSeats;
}

// Peak per-segment confirmed and active held seats for a train/date. The
// occupied value is the combined peak used to guard capacity reductions.
export function calculateDateBookingDemand(
  bookings: Booking[],
  segmentCount: number,
  now: Date,
): DateBookingDemand {
  let confirmedSeats = 0;
  let reservedSeats = 0;
  let occupiedSeats = 0;

  for (let segment = 0; segment < segmentCount; segment++) {
    let segmentConfirmed = 0;
    let segmentReserved = 0;

    for (const booking of bookings) {
      if (!bookingOccupiesSeats(booking, now)) continue;

      const overlaps =
        booking.fromStopIndex <= segment && booking.toStopIndex > segment;
      if (!overlaps) continue;

      if (booking.status === "CONFIRMED") {
        segmentConfirmed += booking.quantity;
      } else {
        segmentReserved += booking.quantity;
      }
    }

    confirmedSeats = Math.max(confirmedSeats, segmentConfirmed);
    reservedSeats = Math.max(reservedSeats, segmentReserved);
    occupiedSeats = Math.max(
      occupiedSeats,
      segmentConfirmed + segmentReserved,
    );
  }

  return { confirmedSeats, reservedSeats, occupiedSeats };
}
