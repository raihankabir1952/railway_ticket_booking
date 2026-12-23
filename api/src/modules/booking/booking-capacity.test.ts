import assert from "node:assert/strict";
import { test } from "node:test";
import { ObjectId } from "mongodb";

import {
  activeBookingFilter,
  bookingCountsTowardCoach,
  calculateDateBookingDemand,
  calculateMaxBookedSeats,
  calculateMaxBookedSeatsForCoach,
} from "./booking-capacity.ts";
import type { Booking } from "./booking.model.ts";

const now = new Date("2026-12-20T10:00:00.000Z");

function makeBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    _id: new ObjectId("691f1c2a4f8e5b00123456aa"),
    passengerId: "691f1c2a4f8e5b00123456c0",
    trainId: "691f1c2a4f8e5b0012345678",
    fromStationId: new ObjectId("691f1c2a4f8e5b0012345601"),
    fromStationName: "Dhaka",
    fromStopIndex: 0,
    toStationId: new ObjectId("691f1c2a4f8e5b0012345602"),
    toStationName: "Chattogram",
    toStopIndex: 1,
    journeyDate: "2026-12-24",
    quantity: 4,
    farePerTicketMinor: 12500,
    totalFareMinor: 50000,
    status: "CONFIRMED",
    expiresAt: new Date("2099-01-01T00:00:00.000Z"),
    createdAt: new Date("2026-12-20T09:00:00.000Z"),
    updatedAt: new Date("2026-12-20T09:00:00.000Z"),
    ...overrides,
  };
}

test("PAID_UNCONFIRMED bookings do not consume capacity", () => {
  const bookings = [
    makeBooking({ status: "CONFIRMED", quantity: 3 }),
    makeBooking({
      _id: new ObjectId("691f1c2a4f8e5b00123456ab"),
      status: "PAID_UNCONFIRMED",
      quantity: 5,
    }),
    makeBooking({
      _id: new ObjectId("691f1c2a4f8e5b00123456ac"),
      status: "CANCELLED",
      quantity: 2,
    }),
    makeBooking({
      _id: new ObjectId("691f1c2a4f8e5b00123456ad"),
      status: "EXPIRED",
      quantity: 6,
    }),
  ];

  assert.equal(
    calculateMaxBookedSeats(bookings, 0, 1, now),
    3,
  );

  assert.deepEqual(
    calculateDateBookingDemand(bookings, 1, now),
    {
      confirmedSeats: 3,
      reservedSeats: 0,
      occupiedSeats: 3,
    },
  );

  const filter = activeBookingFilter(now);
  assert.deepEqual(filter, {
    $or: [
      { status: "CONFIRMED" },
      { status: "PENDING_PAYMENT", expiresAt: { $gt: now } },
    ],
  });
  assert.equal(JSON.stringify(filter).includes("PAID_UNCONFIRMED"), false);
});

test("counts coach bookings and legacy unattributed bookings conservatively", () => {
  const bookings = [
    makeBooking({ quantity: 2, coachKey: "A" }),
    makeBooking({
      _id: new ObjectId("691f1c2a4f8e5b00123456ab"),
      quantity: 3,
      coachKey: "B",
    }),
    makeBooking({
      _id: new ObjectId("691f1c2a4f8e5b00123456ac"),
      quantity: 4,
    }),
  ];

  assert.equal(calculateMaxBookedSeatsForCoach(bookings, "A", 0, 1, now), 6);
  assert.equal(calculateMaxBookedSeatsForCoach(bookings, "B", 0, 1, now), 7);
  assert.equal(bookingCountsTowardCoach({ coachKey: undefined }, "A"), true);
  assert.equal(bookingCountsTowardCoach({ coachKey: "A" }, "B"), false);
});

test("excludes expired holds and uses segment overlap for each coach", () => {
  const bookings = [
    // Segment 0 only.
    makeBooking({
      fromStopIndex: 0,
      toStopIndex: 1,
      quantity: 2,
      coachKey: "A",
    }),
    // Segment 1 only.
    makeBooking({
      _id: new ObjectId("691f1c2a4f8e5b00123456ab"),
      fromStopIndex: 1,
      toStopIndex: 2,
      quantity: 3,
      coachKey: "A",
    }),
    // Overlaps both segments.
    makeBooking({
      _id: new ObjectId("691f1c2a4f8e5b00123456ac"),
      fromStopIndex: 0,
      toStopIndex: 2,
      quantity: 1,
      coachKey: "A",
    }),
    // Expired hold must not occupy capacity.
    makeBooking({
      _id: new ObjectId("691f1c2a4f8e5b00123456ad"),
      fromStopIndex: 0,
      toStopIndex: 2,
      quantity: 9,
      coachKey: "A",
      status: "PENDING_PAYMENT",
      expiresAt: new Date("2026-12-20T09:59:00.000Z"),
    }),
  ];

  // Segment 0 peak: 2 + 1 = 3. Segment 1 peak: 3 + 1 = 4.
  assert.equal(calculateMaxBookedSeatsForCoach(bookings, "A", 0, 2, now), 4);
  assert.equal(calculateMaxBookedSeatsForCoach(bookings, "A", 0, 1, now), 3);
  assert.equal(calculateMaxBookedSeatsForCoach(bookings, "A", 1, 2, now), 4);
});
