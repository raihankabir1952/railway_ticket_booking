import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import {
  Long,
  ObjectId,
  type Filter,
  type FindCursor,
  type Sort,
  type WithId,
} from "mongodb";

import { paymentsCollection, type Payment } from "../payment/payment.model.ts";
import { trainCollection, type Train } from "../train/train.model.ts";
import { userCollection, type User } from "../users/user.model.ts";
import { bookingCollection, type Booking, type BookingStatus } from "./booking.model.ts";
import ticketService from "./ticket.service.ts";

const passengerId = "691f1c2a4f8e5b00123456c0";
const bookingId = "691f1c2a4f8e5b00123456aa";

function makeBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    _id: new ObjectId(bookingId),
    passengerId,
    trainId: "691f1c2a4f8e5b0012345678",
    fromStationId: new ObjectId("691f1c2a4f8e5b0012345601"),
    fromStationName: "Dhaka",
    fromStopIndex: 1,
    toStationId: new ObjectId("691f1c2a4f8e5b0012345602"),
    toStationName: "Chattogram",
    toStopIndex: 2,
    journeyDate: "2026-12-22",
    quantity: 2,
    farePerTicketMinor: 12500,
    totalFareMinor: 25000,
    status: "CONFIRMED",
    expiresAt: new Date("2026-12-22T10:30:00.000Z"),
    createdAt: new Date("2026-12-20T10:00:00.000Z"),
    updatedAt: new Date("2026-12-20T10:05:00.000Z"),
    ...overrides,
  };
}

function makeTrain(overrides: Partial<Train> = {}): Train {
  return {
    _id: "691f1c2a4f8e5b0012345678",
    name: "Subarna Express",
    number: "701",
    origin: "Dhaka",
    destination: "Chattogram",
    departureTime: "07:00",
    arrivalTime: "14:00",
    timezone: "Asia/Dhaka",
    fare: { amountMinor: 50000, currency: "BDT" },
    route: [
      {
        stationId: new ObjectId("691f1c2a4f8e5b0012345601"),
        arrivalTime: null,
        departureTime: "06:45",
        fareFromPreviousMinor: 0,
      },
      {
        stationId: new ObjectId("691f1c2a4f8e5b0012345603"),
        arrivalTime: "07:10",
        departureTime: "07:15",
        fareFromPreviousMinor: 10000,
      },
      {
        stationId: new ObjectId("691f1c2a4f8e5b0012345602"),
        arrivalTime: "13:30",
        departureTime: null,
        fareFromPreviousMinor: 15000,
      },
    ],
    status: "ACTIVE",
    operatorId: "operator-user-id",
    capacity: 100,
    confirmedCount: 4,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

function makePassenger(overrides: Partial<User> = {}): User {
  return {
    _id: new ObjectId(passengerId),
    name: "Ayesha Rahman",
    email: "ayesha@example.com",
    phoneNumber: "01700000000",
    role: "PASSENGER",
    emailVerified: true,
    createdAt: new Date("2026-12-01T10:00:00.000Z"),
    updatedAt: new Date("2026-12-01T10:00:00.000Z"),
    ...overrides,
  };
}

function makePayment(overrides: Partial<Payment> = {}): Payment {
  return {
    _id: new ObjectId("691f1c2a4f8e5b00123456b1"),
    bookingId: new ObjectId(bookingId),
    provider: "SSLCOMMERZ",
    providerTransactionId: "RAIL123456789",
    status: "SUCCEEDED",
    amount: { amountMinor: Long.fromNumber(25000), currency: "BDT" },
    receivedAt: new Date("2026-12-20T10:05:00.000Z"),
    createdAt: new Date("2026-12-20T10:04:00.000Z"),
    updatedAt: new Date("2026-12-20T10:05:00.000Z"),
    ...overrides,
  };
}

function fakePaymentCursor(
  record: { sort?: Sort; limit?: number },
  docs: Payment[],
): FindCursor<WithId<Payment>> {
  const cursor = {
    sort(value: Sort) {
      record.sort = value;
      return cursor;
    },
    limit(value: number) {
      record.limit = value;
      return cursor;
    },
    toArray: async () => docs,
  };

  return cursor as unknown as FindCursor<WithId<Payment>>;
}

interface SetupOptions {
  booking?: Booking | null;
  payments?: Payment[];
  train?: Train | null;
  passenger?: User | null;
}

function setupMocks(t: TestContext, options: SetupOptions = {}) {
  const state = {
    bookingFilters: [] as unknown[],
    paymentSort: undefined as Sort | undefined,
    paymentLimit: undefined as number | undefined,
    paymentFindCalls: 0,
    trainFindCalls: 0,
    passengerFindCalls: 0,
  };

  const booking =
    options.booking === undefined ? makeBooking() : options.booking;
  const payments = options.payments ?? [makePayment()];
  const train = options.train === undefined ? makeTrain() : options.train;
  const passenger =
    options.passenger === undefined ? makePassenger() : options.passenger;

  t.mock.method(
    bookingCollection,
    "findOne",
    async (filter: Filter<Booking>) => {
      state.bookingFilters.push(filter);
      return booking as WithId<Booking> | null;
    },
  );

  t.mock.method(paymentsCollection, "find", () => {
    state.paymentFindCalls += 1;
    const record: { sort?: Sort; limit?: number } = {};
    const cursor = fakePaymentCursor(record, payments);

    const originalSort = cursor.sort.bind(cursor);
    cursor.sort = ((value: Sort) => {
      state.paymentSort = value;
      return originalSort(value);
    }) as typeof cursor.sort;

    const originalLimit = cursor.limit.bind(cursor);
    cursor.limit = ((value: number) => {
      state.paymentLimit = value;
      return originalLimit(value);
    }) as typeof cursor.limit;

    return cursor;
  });

  t.mock.method(trainCollection, "findOne", async () => {
    state.trainFindCalls += 1;
    return train as WithId<Train> | null;
  });

  t.mock.method(userCollection, "findOne", async () => {
    state.passengerFindCalls += 1;
    return passenger as WithId<User> | null;
  });

  return state;
}

test("returns ticket data for an owned, confirmed and paid booking", async (t) => {
  const state = setupMocks(t);

  const result = await ticketService.getBookingTicket(bookingId, passengerId);

  assert.equal(result.status, "success");

  if (result.status !== "success") return;

  assert.deepEqual(state.bookingFilters[0], {
    _id: new ObjectId(bookingId),
    passengerId,
  });
  assert.deepEqual(state.paymentSort, { createdAt: -1, _id: -1 });
  assert.equal(state.paymentLimit, 1);
  assert.deepEqual(result.ticket, {
    bookingId,
    bookingReference: bookingId,
    bookingStatus: "CONFIRMED",
    trainNumber: "701",
    trainName: "Subarna Express",
    fromStation: "Dhaka",
    toStation: "Chattogram",
    journeyDate: "2026-12-22",
    departureTime: "07:15",
    arrivalTime: "13:30",
    quantity: 2,
    coachLabel: null,
    passengerName: "Ayesha Rahman",
    passengerEmail: "ayesha@example.com",
    totalFareMinor: 25000,
    currency: "BDT",
    paymentStatus: "SUCCEEDED",
    transactionReference: "RAIL123456789",
  });
});

test("includes coach attribution for bookings that selected a coach", async (t) => {
  setupMocks(t, {
    booking: makeBooking({ coachKey: "A", coachLabel: "A" }),
  });

  const result = await ticketService.getBookingTicket(bookingId, passengerId);

  assert.equal(result.status, "success");

  if (result.status !== "success") return;

  assert.equal(result.ticket.coachLabel, "A");
});

test("falls back to train-level times when the train has no route", async (t) => {
  setupMocks(t, { train: makeTrain({ route: undefined }) });

  const result = await ticketService.getBookingTicket(bookingId, passengerId);

  assert.equal(result.status, "success");

  if (result.status !== "success") return;

  assert.equal(result.ticket.departureTime, "07:00");
  assert.equal(result.ticket.arrivalTime, "14:00");
});

test("does not expose another passenger's booking", async (t) => {
  const state = setupMocks(t, { booking: null });

  const result = await ticketService.getBookingTicket(
    bookingId,
    "691f1c2a4f8e5b00123456c1",
  );

  assert.deepEqual(result, { status: "not-found" });
  assert.deepEqual(state.bookingFilters[0], {
    _id: new ObjectId(bookingId),
    passengerId: "691f1c2a4f8e5b00123456c1",
  });
  assert.equal(state.paymentFindCalls, 0);
  assert.equal(state.trainFindCalls, 0);
  assert.equal(state.passengerFindCalls, 0);
});

test("rejects pending, cancelled and expired bookings", async (t) => {
  let currentBooking = makeBooking();
  let paymentFindCalls = 0;

  t.mock.method(
    bookingCollection,
    "findOne",
    async () => currentBooking as WithId<Booking>,
  );
  t.mock.method(paymentsCollection, "find", () => {
    paymentFindCalls += 1;
    return fakePaymentCursor({}, [makePayment()]);
  });

  for (const status of [
    "PENDING_PAYMENT",
    "PAID_UNCONFIRMED",
    "CANCELLED",
    "EXPIRED",
  ] satisfies BookingStatus[]) {
    currentBooking = makeBooking({ status });

    const result = await ticketService.getBookingTicket(bookingId, passengerId);

    assert.deepEqual(result, { status: "not-confirmed" });
  }

  assert.equal(paymentFindCalls, 0);
});

test("rejects confirmed bookings whose latest payment did not succeed", async (t) => {
  let payments: Payment[] = [];
  let trainFindCalls = 0;
  let passengerFindCalls = 0;

  t.mock.method(
    bookingCollection,
    "findOne",
    async () => makeBooking() as WithId<Booking>,
  );
  t.mock.method(paymentsCollection, "find", () =>
    fakePaymentCursor({}, payments),
  );
  t.mock.method(trainCollection, "findOne", async () => {
    trainFindCalls += 1;
    return makeTrain() as WithId<Train>;
  });
  t.mock.method(userCollection, "findOne", async () => {
    passengerFindCalls += 1;
    return makePassenger() as WithId<User>;
  });

  for (const status of [
    "PENDING",
    "FAILED",
    "CANCELLED",
    "EXPIRED",
  ] as const) {
    payments = [makePayment({ status })];

    const result = await ticketService.getBookingTicket(bookingId, passengerId);

    assert.deepEqual(result, { status: "payment-not-successful" });
  }

  // No payment record at all
  payments = [];
  assert.deepEqual(
    await ticketService.getBookingTicket(bookingId, passengerId),
    { status: "payment-not-successful" },
  );

  assert.equal(trainFindCalls, 0);
  assert.equal(passengerFindCalls, 0);
});

test("rejects malformed booking IDs without querying the database", async (t) => {
  const state = setupMocks(t);

  for (const invalidId of ["", "not-an-id", "123", "z".repeat(24)]) {
    const result = await ticketService.getBookingTicket(invalidId, passengerId);

    assert.deepEqual(result, { status: "invalid-booking-id" });
  }

  assert.equal(state.bookingFilters.length, 0);
  assert.equal(state.paymentFindCalls, 0);
});

test("returns a downloadable PDF with a meaningful filename", async (t) => {
  setupMocks(t);

  const result = await ticketService.generateTicketDownload(
    bookingId,
    passengerId,
    new Date("2026-12-22T17:25:00.000Z"),
  );

  assert.equal(result.status, "success");

  if (result.status !== "success") return;

  assert.equal(
    result.filename,
    `Railway-Express-Ticket-${bookingId}.pdf`,
  );
  assert.equal(result.pdf.subarray(0, 5).toString("latin1"), "%PDF-");
  assert.ok(result.pdf.length > 1000);
});
