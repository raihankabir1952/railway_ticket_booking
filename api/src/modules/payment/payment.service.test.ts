import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import {
  Long,
  ObjectId,
  type ClientSession,
  type Filter,
  type FindCursor,
  type UpdateFilter,
  type WithId,
} from "mongodb";
import SSLCommerzPayment from "sslcommerz-lts";

import { client } from "../../config/db.ts";
import { bookingCollection, type Booking } from "../booking/booking.model.ts";
import { trainCollection, type Train } from "../train/train.model.ts";
import { PAID_UNCONFIRMED_NOTICE } from "./payment.constants.ts";
import { paymentsCollection, type Payment } from "./payment.model.ts";
import paymentService from "./payment.service.ts";
import {
  signSslCommerzPayload,
  useTestSslCommerzCredentials,
} from "./payment.test-helpers.ts";

const passengerId = "691f1c2a4f8e5b00123456c0";
const paymentId = new ObjectId("691f1c2a4f8e5b00123456b1");
const bookingId = new ObjectId("691f1c2a4f8e5b00123456aa");
const trainId = "691f1c2a4f8e5b0012345678";
const transactionId = "RAIL123456789";
const validationId = "VAL-123";

function makePayment(overrides: Partial<Payment> = {}): Payment {
  return {
    _id: paymentId,
    bookingId,
    provider: "SSLCOMMERZ",
    providerTransactionId: transactionId,
    status: "PENDING",
    amount: { amountMinor: Long.fromNumber(25000), currency: "BDT" },
    createdAt: new Date("2026-12-20T10:04:00.000Z"),
    updatedAt: new Date("2026-12-20T10:04:00.000Z"),
    ...overrides,
  };
}

function makeBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    _id: bookingId,
    passengerId,
    trainId,
    fromStationId: new ObjectId("691f1c2a4f8e5b0012345601"),
    fromStationName: "Dhaka",
    fromStopIndex: 0,
    toStationId: new ObjectId("691f1c2a4f8e5b0012345602"),
    toStationName: "Chattogram",
    toStopIndex: 2,
    journeyDate: "2026-12-24",
    quantity: 2,
    farePerTicketMinor: 12500,
    totalFareMinor: 25000,
    status: "PENDING_PAYMENT",
    expiresAt: new Date("2099-01-01T00:00:00.000Z"),
    createdAt: new Date("2026-12-20T10:00:00.000Z"),
    updatedAt: new Date("2026-12-20T10:00:00.000Z"),
    ...overrides,
  };
}

function makeValidation(
  payment: Payment = makePayment(),
  overrides: Record<string, unknown> = {},
) {
  return {
    status: "VALID",
    tran_id: payment.providerTransactionId,
    amount: (Number(payment.amount.amountMinor) / 100).toFixed(2),
    currency: payment.amount.currency,
    risk_level: "0",
    ...overrides,
  };
}

function valuesEqual(actual: unknown, expected: unknown): boolean {
  if (expected instanceof ObjectId) {
    return actual instanceof ObjectId && actual.equals(expected);
  }

  return actual === expected;
}

function matchesFilter(doc: unknown, filter: Record<string, unknown>): boolean {
  const record = doc as Record<string, unknown>;

  for (const [key, expected] of Object.entries(filter)) {
    const actual = record[key];

    if (
      expected &&
      typeof expected === "object" &&
      !(expected instanceof ObjectId) &&
      "$in" in expected
    ) {
      const values = (expected as { $in: unknown[] }).$in;
      if (!values.some((value) => valuesEqual(actual, value))) {
        return false;
      }
      continue;
    }

    if (!valuesEqual(actual, expected)) return false;
  }

  return true;
}

interface UpdateCall {
  collection: "payments" | "bookings";
  filter: Record<string, unknown>;
  update: Record<string, unknown>;
}

interface OperationCall {
  collection: "payments" | "bookings";
  operation: "findOne" | "updateOne";
  filter: Record<string, unknown>;
  inTransaction: boolean;
  session: ClientSession | undefined;
}

interface FakeState {
  payments: Map<string, Payment>;
  bookings: Map<string, Booking>;
  validation: Record<string, unknown>;
  validationCalls: unknown[];
  updateCalls: UpdateCall[];
  operationCalls: OperationCall[];
  transactionOptions: unknown[];
  trainUpdateCalls: number;
  transactionCount: number;
  rejectPaymentUpdates: boolean;
  rejectBookingUpdates: boolean;
}

function cloneMap<T>(map: Map<string, T>): Map<string, T> {
  return new Map(
    [...map.entries()].map(([key, value]) => [key, { ...value }]),
  );
}

function restoreMap<T>(target: Map<string, T>, snapshot: Map<string, T>) {
  target.clear();
  for (const [key, value] of snapshot) {
    target.set(key, value);
  }
}

function findInMap<T>(
  map: Map<string, T>,
  filter: Record<string, unknown>,
): T | null {
  for (const doc of map.values()) {
    if (matchesFilter(doc, filter)) {
      return { ...doc };
    }
  }
  return null;
}

function applyUpdate<T extends object>(
  map: Map<string, T>,
  filter: Record<string, unknown>,
  update: Record<string, unknown>,
): { modified: boolean } {
  const $set = (update.$set ?? {}) as Record<string, unknown>;

  for (const [key, doc] of map.entries()) {
    if (!matchesFilter(doc, filter)) continue;

    map.set(key, { ...doc, ...$set } as T);
    return { modified: true };
  }

  return { modified: false };
}

function setupPaymentHarness(
  t: TestContext,
  options: {
    payment?: Payment;
    booking?: Booking | null;
    validation?: Record<string, unknown>;
  } = {},
) {
  const payment = options.payment ?? makePayment();
  const booking =
    options.booking === undefined ? makeBooking() : options.booking;

  const state: FakeState = {
    payments: new Map([[payment._id.toString(), payment]]),
    bookings: new Map(
      booking ? [[booking._id.toString(), booking]] : [],
    ),
    validation: options.validation ?? makeValidation(payment),
    validationCalls: [],
    updateCalls: [],
    operationCalls: [],
    transactionOptions: [],
    trainUpdateCalls: 0,
    transactionCount: 0,
    rejectPaymentUpdates: false,
    rejectBookingUpdates: false,
  };

  let inTransaction = false;

  t.mock.method(
    paymentsCollection,
    "findOne",
    async (
      filter: Filter<Payment>,
      findOptions?: { session?: ClientSession },
    ): Promise<WithId<Payment> | null> => {
      state.operationCalls.push({
        collection: "payments",
        operation: "findOne",
        filter: filter as Record<string, unknown>,
        inTransaction,
        session: findOptions?.session,
      });

      return findInMap(
        state.payments,
        filter as Record<string, unknown>,
      ) as WithId<Payment> | null;
    },
  );

  t.mock.method(
    bookingCollection,
    "findOne",
    async (
      filter: Filter<Booking>,
      findOptions?: { session?: ClientSession },
    ): Promise<WithId<Booking> | null> => {
      state.operationCalls.push({
        collection: "bookings",
        operation: "findOne",
        filter: filter as Record<string, unknown>,
        inTransaction,
        session: findOptions?.session,
      });

      return findInMap(
        state.bookings,
        filter as Record<string, unknown>,
      ) as WithId<Booking> | null;
    },
  );

  t.mock.method(
    paymentsCollection,
    "updateOne",
    async (
      filter: Filter<Payment>,
      update: UpdateFilter<Payment>,
      updateOptions?: { session?: ClientSession },
    ) => {
      const filterRecord = filter as Record<string, unknown>;
      const updateRecord = update as Record<string, unknown>;
      state.updateCalls.push({
        collection: "payments",
        filter: filterRecord,
        update: updateRecord,
      });
      state.operationCalls.push({
        collection: "payments",
        operation: "updateOne",
        filter: filterRecord,
        inTransaction,
        session: updateOptions?.session,
      });

      if (state.rejectPaymentUpdates) {
        return {
          acknowledged: true,
          matchedCount: 0,
          modifiedCount: 0,
          upsertedCount: 0,
          upsertedId: null,
        };
      }

      const { modified } = applyUpdate(
        state.payments,
        filterRecord,
        updateRecord,
      );

      return {
        acknowledged: true,
        matchedCount: modified ? 1 : 0,
        modifiedCount: modified ? 1 : 0,
        upsertedCount: 0,
        upsertedId: null,
      };
    },
  );

  t.mock.method(
    bookingCollection,
    "updateOne",
    async (
      filter: Filter<Booking>,
      update: UpdateFilter<Booking>,
      updateOptions?: { session?: ClientSession },
    ) => {
      const filterRecord = filter as Record<string, unknown>;
      const updateRecord = update as Record<string, unknown>;
      state.updateCalls.push({
        collection: "bookings",
        filter: filterRecord,
        update: updateRecord,
      });
      state.operationCalls.push({
        collection: "bookings",
        operation: "updateOne",
        filter: filterRecord,
        inTransaction,
        session: updateOptions?.session,
      });

      if (state.rejectBookingUpdates) {
        return {
          acknowledged: true,
          matchedCount: 0,
          modifiedCount: 0,
          upsertedCount: 0,
          upsertedId: null,
        };
      }

      const { modified } = applyUpdate(
        state.bookings,
        filterRecord,
        updateRecord,
      );

      return {
        acknowledged: true,
        matchedCount: modified ? 1 : 0,
        modifiedCount: modified ? 1 : 0,
        upsertedCount: 0,
        upsertedId: null,
      };
    },
  );

  const trainUpdate = t.mock.method(
    trainCollection,
    "updateOne",
    async () => {
      state.trainUpdateCalls += 1;
      return {
        acknowledged: true,
        matchedCount: 1,
        modifiedCount: 1,
        upsertedCount: 0,
        upsertedId: null,
      };
    },
  );

  t.mock.method(
    SSLCommerzPayment.prototype,
    "validate",
    async (payload: { val_id?: string }) => {
      state.validationCalls.push(payload);
      return state.validation;
    },
  );

  let transactionQueue: Promise<unknown> = Promise.resolve();

  const session = {
    withTransaction: async (
      callback: (session: ClientSession) => Promise<unknown>,
      transactionOptions?: unknown,
    ) => {
      state.transactionOptions.push(transactionOptions);

      const run = transactionQueue.then(async () => {
        state.transactionCount += 1;
        const paymentSnapshot = cloneMap(state.payments);
        const bookingSnapshot = cloneMap(state.bookings);

        // The fake queue serializes transaction callbacks. This models
        // duplicate application handling only; real MongoDB write-conflict
        // retry behavior requires a replica-set test environment.
        inTransaction = true;

        try {
          return await callback(session as unknown as ClientSession);
        } catch (error) {
          // Emulate MongoDB transaction abort: undo every write in the
          // transaction before surfacing the failure.
          restoreMap(state.payments, paymentSnapshot);
          restoreMap(state.bookings, bookingSnapshot);
          throw error;
        } finally {
          inTransaction = false;
        }
      });

      transactionQueue = run.then(
        () => undefined,
        () => undefined,
      );

      return run;
    },
    endSession: async () => {},
  } as unknown as ClientSession;

  t.mock.method(client, "startSession", () => session);

  return { state, payment, booking, trainUpdate, session };
}

function assertTransactionSessions(
  state: FakeState,
  session: ClientSession,
) {
  const transactionCalls = state.operationCalls.filter(
    (call) => call.inTransaction,
  );

  assert.ok(transactionCalls.length > 0);

  for (const call of transactionCalls) {
    assert.equal(call.session, session);
  }
}

const expectedTransactionOptions = {
  readConcern: { level: "snapshot" },
  writeConcern: { w: "majority" },
};

function getPayment(state: FakeState): Payment {
  const payment = state.payments.get(paymentId.toString());
  assert.ok(payment);
  return payment;
}

function getBooking(state: FakeState): Booking {
  const booking = state.bookings.get(bookingId.toString());
  assert.ok(booking);
  return booking;
}

test("confirms an active booking on a normal verified success callback", async (t) => {
  const { state } = setupPaymentHarness(t);

  const result = await paymentService.verifyPayment({
    valId: validationId,
    transactionId,
  });

  assert.equal(result.status, "verified");
  if (result.status !== "verified") return;

  assert.equal(result.outcome, "CONFIRMED");
  assert.equal(result.duplicate, false);
  assert.equal(result.paymentId.toString(), paymentId.toString());
  assert.equal(result.bookingId.toString(), bookingId.toString());

  const payment = getPayment(state);
  const booking = getBooking(state);

  assert.equal(payment.status, "SUCCEEDED");
  assert.equal(payment.providerValidationId, validationId);
  assert.ok(payment.receivedAt instanceof Date);
  assert.equal(booking.status, "CONFIRMED");
  assert.equal(state.transactionCount, 1);
  assert.equal(state.trainUpdateCalls, 0);

  const paymentUpdate = state.updateCalls.find(
    (call) => call.collection === "payments",
  );
  const bookingUpdate = state.updateCalls.find(
    (call) => call.collection === "bookings",
  );

  assert.equal(paymentUpdate?.filter.status, "PENDING");
  assert.equal(bookingUpdate?.filter.status, "PENDING_PAYMENT");
  assert.equal("notice" in result, false);
});

test("payment success preserves the booking's selected coach attribution", async (t) => {
  const { state } = setupPaymentHarness(t, {
    booking: makeBooking({
      status: "PENDING_PAYMENT",
      coachKey: "B",
      coachLabel: "B",
    }),
  });

  const result = await paymentService.verifyPayment({
    valId: validationId,
    transactionId,
  });

  assert.equal(result.status, "verified");
  if (result.status !== "verified") return;

  const booking = getBooking(state);
  assert.equal(booking.status, "CONFIRMED");
  assert.equal(booking.coachKey, "B");
  assert.equal(booking.coachLabel, "B");
});

test("payment success transaction uses the approved options and passes the session to every operation", async (t) => {
  const { state, session } = setupPaymentHarness(t);

  await paymentService.verifyPayment({
    valId: validationId,
    transactionId,
  });

  assert.equal(state.transactionCount, 1);
  assert.deepEqual(
    state.transactionOptions,
    [expectedTransactionOptions],
  );

  assertTransactionSessions(state, session);

  const transactionCalls = state.operationCalls.filter(
    (call) => call.inTransaction,
  );

  assert.ok(
    transactionCalls.some(
      (call) =>
        call.collection === "payments" && call.operation === "findOne",
    ),
  );
  assert.ok(
    transactionCalls.some(
      (call) =>
        call.collection === "bookings" &&
        call.operation === "findOne",
    ),
  );
  assert.ok(
    transactionCalls.some(
      (call) =>
        call.collection === "bookings" &&
        call.operation === "updateOne",
    ),
  );
  assert.ok(
    transactionCalls.some(
      (call) =>
        call.collection === "payments" &&
        call.operation === "updateOne",
    ),
  );
});

test("duplicate success callback for a SUCCEEDED payment is a no-op", async (t) => {
  const payment = makePayment({
    status: "SUCCEEDED",
    providerValidationId: validationId,
    receivedAt: new Date("2026-12-20T10:05:00.000Z"),
  });
  const { state } = setupPaymentHarness(t, {
    payment,
    booking: makeBooking({ status: "CONFIRMED" }),
  });

  const result = await paymentService.verifyPayment({
    valId: validationId,
    transactionId,
  });

  assert.deepEqual(result, {
    status: "verified",
    outcome: "CONFIRMED",
    duplicate: true,
    paymentId,
    bookingId,
  });
  assert.equal(state.updateCalls.length, 0);
  assert.equal(state.validationCalls.length, 0);
  assert.equal(state.transactionCount, 0);
  assert.equal(getPayment(state).status, "SUCCEEDED");
  assert.equal(getBooking(state).status, "CONFIRMED");
});

test("duplicate success callback for a late-success payment keeps PAID_UNCONFIRMED without writes", async (t) => {
  const payment = makePayment({
    status: "SUCCEEDED",
    providerValidationId: validationId,
    receivedAt: new Date("2026-12-20T10:05:00.000Z"),
  });
  const { state } = setupPaymentHarness(t, {
    payment,
    booking: makeBooking({ status: "PAID_UNCONFIRMED" }),
  });

  const result = await paymentService.verifyPayment({
    valId: validationId,
    transactionId,
  });

  assert.equal(result.status, "verified");
  if (result.status !== "verified") return;

  assert.equal(result.outcome, "PAID_UNCONFIRMED");
  assert.equal(result.duplicate, true);
  assert.equal(result.notice, PAID_UNCONFIRMED_NOTICE);
  assert.equal(state.updateCalls.length, 0);
  assert.equal(state.validationCalls.length, 0);
});

test("duplicate success callback with mismatched valId is rejected without writes", async (t) => {
  const payment = makePayment({
    status: "SUCCEEDED",
    providerValidationId: validationId,
    receivedAt: new Date("2026-12-20T10:05:00.000Z"),
  });
  const { state } = setupPaymentHarness(t, {
    payment,
    booking: makeBooking({ status: "CONFIRMED" }),
  });

  const result = await paymentService.verifyPayment({
    valId: "VAL-TAMPERED",
    transactionId,
  });

  assert.deepEqual(result, { status: "validation-failed" });
  assert.equal(state.updateCalls.length, 0);
  assert.equal(state.validationCalls.length, 0);
  assert.equal(state.transactionCount, 0);
  assert.equal(getPayment(state).status, "SUCCEEDED");
  assert.equal(getBooking(state).status, "CONFIRMED");
});

test("duplicate success callback without a stored provider validation reference is rejected", async (t) => {
  const payment = makePayment({
    status: "SUCCEEDED",
    providerValidationId: null,
    receivedAt: new Date("2026-12-20T10:05:00.000Z"),
  });
  const { state } = setupPaymentHarness(t, {
    payment,
    booking: makeBooking({ status: "CONFIRMED" }),
  });

  const result = await paymentService.verifyPayment({
    valId: validationId,
    transactionId,
  });

  assert.deepEqual(result, { status: "validation-failed" });
  assert.equal(state.updateCalls.length, 0);
  assert.equal(state.validationCalls.length, 0);
  assert.equal(state.transactionCount, 0);
});

test("duplicate success callback with a missing booking returns NO_OP without writes", async (t) => {
  const payment = makePayment({
    status: "SUCCEEDED",
    providerValidationId: validationId,
    receivedAt: new Date("2026-12-20T10:05:00.000Z"),
  });
  const { state } = setupPaymentHarness(t, {
    payment,
    booking: null,
  });

  const result = await paymentService.verifyPayment({
    valId: validationId,
    transactionId,
  });

  assert.deepEqual(result, {
    status: "verified",
    outcome: "NO_OP",
    duplicate: true,
    paymentId,
    bookingId,
  });
  assert.equal("notice" in result, false);
  assert.equal(state.updateCalls.length, 0);
  assert.equal(state.validationCalls.length, 0);
  assert.equal(state.transactionCount, 0);
  assert.equal(getPayment(state).status, "SUCCEEDED");
});

test("duplicate success callback for non-confirmed, non-paid-unconfirmed bookings returns NO_OP", async (t) => {
  for (const bookingStatus of [
    "EXPIRED",
    "CANCELLED",
    "PENDING_PAYMENT",
  ] as const) {
    await t.test(bookingStatus, async (subtest) => {
      const payment = makePayment({
        status: "SUCCEEDED",
        providerValidationId: validationId,
        receivedAt: new Date("2026-12-20T10:05:00.000Z"),
      });
      const { state } = setupPaymentHarness(subtest, {
        payment,
        booking: makeBooking({ status: bookingStatus }),
      });

      const result = await paymentService.verifyPayment({
        valId: validationId,
        transactionId,
      });

      assert.deepEqual(result, {
        status: "verified",
        outcome: "NO_OP",
        duplicate: true,
        paymentId,
        bookingId,
      });
      assert.equal("notice" in result, false);
      assert.equal(state.updateCalls.length, 0);
      assert.equal(state.validationCalls.length, 0);
      assert.equal(state.transactionCount, 0);
      assert.equal(getBooking(state).status, bookingStatus);
    });
  }
});

test("duplicate success callbacks racing through the mocked transaction queue confirm exactly once", async (t) => {
  const { state } = setupPaymentHarness(t);

  const [first, second] = await Promise.all([
    paymentService.verifyPayment({
      valId: validationId,
      transactionId,
    }),
    paymentService.verifyPayment({
      valId: validationId,
      transactionId,
    }),
  ]);

  const results = [first, second];
  assert.ok(results.every((result) => result.status === "verified"));

  const created = results.filter(
    (result) =>
      result.status === "verified" && result.duplicate === false,
  );
  const duplicates = results.filter(
    (result) =>
      result.status === "verified" && result.duplicate === true,
  );

  assert.equal(created.length, 1);
  assert.equal(duplicates.length, 1);
  assert.ok(
    created[0]?.status === "verified" &&
      created[0].outcome === "CONFIRMED",
  );
  assert.ok(
    duplicates[0]?.status === "verified" &&
      duplicates[0].outcome === "CONFIRMED",
  );

  const paymentUpdates = state.updateCalls.filter(
    (call) => call.collection === "payments",
  );
  const bookingUpdates = state.updateCalls.filter(
    (call) => call.collection === "bookings",
  );

  assert.equal(paymentUpdates.length, 1);
  assert.equal(bookingUpdates.length, 1);
  assert.equal(getPayment(state).status, "SUCCEEDED");
  assert.equal(getBooking(state).status, "CONFIRMED");
});

test("conditional payment update failure aborts and rolls back the booking update", async (t) => {
  const { state } = setupPaymentHarness(t);
  state.rejectPaymentUpdates = true;

  await assert.rejects(
    paymentService.verifyPayment({
      valId: validationId,
      transactionId,
    }),
    /Payment confirmation failed/,
  );

  assert.equal(state.transactionCount, 1);
  assert.ok(
    state.updateCalls.some(
      (call) => call.collection === "bookings",
    ),
  );
  assert.ok(
    state.updateCalls.some((call) => call.collection === "payments"),
  );
  assert.equal(getBooking(state).status, "PENDING_PAYMENT");
  assert.equal(getPayment(state).status, "PENDING");
});

test("conditional booking update failure aborts without confirming payment", async (t) => {
  const { state } = setupPaymentHarness(t);
  state.rejectBookingUpdates = true;

  await assert.rejects(
    paymentService.verifyPayment({
      valId: validationId,
      transactionId,
    }),
    /Booking confirmation failed/,
  );

  assert.equal(state.transactionCount, 1);
  assert.equal(
    state.updateCalls.filter((call) => call.collection === "payments")
      .length,
    0,
  );
  assert.equal(getBooking(state).status, "PENDING_PAYMENT");
  assert.equal(getPayment(state).status, "PENDING");
});

test("booking expiry conditional update failure aborts the transaction", async (t) => {
  const payment = makePayment();
  const { state, session } = setupPaymentHarness(t, {
    payment,
    booking: makeBooking({
      expiresAt: new Date("2020-01-01T00:00:00.000Z"),
    }),
  });
  state.rejectBookingUpdates = true;

  await assert.rejects(
    paymentService.verifyPayment({
      valId: validationId,
      transactionId,
    }),
    /Booking expiration update failed/,
  );

  assert.equal(state.transactionCount, 1);
  assert.deepEqual(
    state.transactionOptions,
    [expectedTransactionOptions],
  );

  const bookingUpdates = state.updateCalls.filter(
    (call) => call.collection === "bookings",
  );
  const paymentUpdates = state.updateCalls.filter(
    (call) => call.collection === "payments",
  );

  assert.equal(bookingUpdates.length, 1);
  assert.equal(bookingUpdates[0]?.filter.status, "PENDING_PAYMENT");
  assert.equal(
    (bookingUpdates[0]?.update.$set as Record<string, unknown> | undefined)
      ?.status,
    "EXPIRED",
  );
  assert.equal(paymentUpdates.length, 0);
  assert.equal(getBooking(state).status, "PENDING_PAYMENT");
  assert.equal(getPayment(state).status, "PENDING");
  assertTransactionSessions(state, session);
});

test("verified late success moves an EXPIRED payment and EXPIRED booking to Option A without capacity changes", async (t) => {
  const payment = makePayment({ status: "EXPIRED" });
  const { state, session } = setupPaymentHarness(t, {
    payment,
    booking: makeBooking({ status: "EXPIRED" }),
  });

  const result = await paymentService.verifyPayment({
    valId: validationId,
    transactionId,
  });

  assert.equal(result.status, "verified");
  if (result.status !== "verified") return;

  assert.equal(result.outcome, "PAID_UNCONFIRMED");
  assert.equal(result.duplicate, false);
  assert.equal(result.notice, PAID_UNCONFIRMED_NOTICE);
  assert.equal(
    PAID_UNCONFIRMED_NOTICE,
    "Ticket is not available anymore. Your money will be refunded in 48 hours.",
  );

  const updatedPayment = getPayment(state);
  const updatedBooking = getBooking(state);

  assert.equal(updatedPayment.status, "SUCCEEDED");
  assert.equal(updatedPayment.providerValidationId, validationId);
  assert.ok(updatedPayment.receivedAt instanceof Date);
  assert.equal(updatedBooking.status, "PAID_UNCONFIRMED");
  assert.equal(state.transactionCount, 1);
  assert.deepEqual(
    state.transactionOptions,
    [expectedTransactionOptions],
  );
  assertTransactionSessions(state, session);

  // Notice text is rendered from the constant, never stored as DB text.
  assert.equal(
    JSON.stringify({ updatedPayment, updatedBooking }).includes(
      PAID_UNCONFIRMED_NOTICE,
    ),
    false,
  );

  // No capacity/train write occurs for late success.
  assert.equal(state.trainUpdateCalls, 0);

  const paymentUpdate = state.updateCalls.find(
    (call) => call.collection === "payments",
  );
  const bookingUpdate = state.updateCalls.find(
    (call) => call.collection === "bookings",
  );

  assert.equal(paymentUpdate?.filter.status, "EXPIRED");
  assert.equal(bookingUpdate?.filter.status, "EXPIRED");

  const paymentSet = paymentUpdate?.update.$set as
    | Record<string, unknown>
    | undefined;
  const bookingSet = bookingUpdate?.update.$set as
    | Record<string, unknown>
    | undefined;

  assert.equal(paymentSet?.status, "SUCCEEDED");
  assert.equal(paymentSet?.providerValidationId, validationId);
  assert.equal(bookingSet?.status, "PAID_UNCONFIRMED");
});

test("Option A conditional booking update failure aborts and rolls back the late-success transition", async (t) => {
  const payment = makePayment({ status: "EXPIRED" });
  const { state, session } = setupPaymentHarness(t, {
    payment,
    booking: makeBooking({ status: "EXPIRED" }),
  });
  state.rejectBookingUpdates = true;

  await assert.rejects(
    paymentService.verifyPayment({
      valId: validationId,
      transactionId,
    }),
    /Late payment booking update failed/,
  );

  assert.equal(state.transactionCount, 1);
  assert.equal(
    state.updateCalls.filter((call) => call.collection === "bookings")
      .length,
    1,
  );
  assert.equal(
    state.updateCalls.filter((call) => call.collection === "payments")
      .length,
    0,
  );
  assert.equal(getBooking(state).status, "EXPIRED");
  assert.equal(getPayment(state).status, "EXPIRED");
  assertTransactionSessions(state, session);
});

test("Option A conditional payment update failure aborts and rolls back the booking update", async (t) => {
  const payment = makePayment({ status: "EXPIRED" });
  const { state, session } = setupPaymentHarness(t, {
    payment,
    booking: makeBooking({ status: "EXPIRED" }),
  });
  state.rejectPaymentUpdates = true;

  await assert.rejects(
    paymentService.verifyPayment({
      valId: validationId,
      transactionId,
    }),
    /Late payment confirmation failed/,
  );

  assert.equal(state.transactionCount, 1);
  assert.equal(
    state.updateCalls.filter((call) => call.collection === "bookings")
      .length,
    1,
  );
  assert.equal(
    state.updateCalls.filter((call) => call.collection === "payments")
      .length,
    1,
  );
  assert.equal(getBooking(state).status, "EXPIRED");
  assert.equal(getPayment(state).status, "EXPIRED");
  assertTransactionSessions(state, session);
});

test("duplicate late-success callbacks racing through the mocked transaction queue keep one PAID_UNCONFIRMED outcome", async (t) => {
  const payment = makePayment({ status: "EXPIRED" });
  const { state, session } = setupPaymentHarness(t, {
    payment,
    booking: makeBooking({ status: "EXPIRED" }),
  });

  const [first, second] = await Promise.all([
    paymentService.verifyPayment({
      valId: validationId,
      transactionId,
    }),
    paymentService.verifyPayment({
      valId: validationId,
      transactionId,
    }),
  ]);

  const results = [first, second];
  assert.ok(results.every((result) => result.status === "verified"));

  const created = results.filter(
    (result) =>
      result.status === "verified" && result.duplicate === false,
  );
  const duplicates = results.filter(
    (result) =>
      result.status === "verified" && result.duplicate === true,
  );

  assert.equal(created.length, 1);
  assert.equal(duplicates.length, 1);

  for (const result of results) {
    if (result.status !== "verified") return;
    assert.equal(result.outcome, "PAID_UNCONFIRMED");
    assert.equal(result.notice, PAID_UNCONFIRMED_NOTICE);
  }

  assert.equal(
    state.updateCalls.filter((call) => call.collection === "payments")
      .length,
    1,
  );
  assert.equal(
    state.updateCalls.filter((call) => call.collection === "bookings")
      .length,
    1,
  );
  assert.equal(getPayment(state).status, "SUCCEEDED");
  assert.equal(getBooking(state).status, "PAID_UNCONFIRMED");
  assert.equal(state.trainUpdateCalls, 0);
  assertTransactionSessions(state, session);
});

test("unverified callback cannot trigger the late-success transition", async (t) => {
  const payment = makePayment({ status: "EXPIRED" });
  const { state } = setupPaymentHarness(t, {
    payment,
    booking: makeBooking({ status: "EXPIRED" }),
    validation: makeValidation(payment, { status: "INVALID" }),
  });

  const result = await paymentService.verifyPayment({
    valId: validationId,
    transactionId,
  });

  assert.deepEqual(result, { status: "validation-failed" });
  assert.equal(state.updateCalls.length, 0);
  assert.equal(state.transactionCount, 0);
  assert.equal(getPayment(state).status, "EXPIRED");
  assert.equal(getBooking(state).status, "EXPIRED");
  assert.equal(state.trainUpdateCalls, 0);
});

test("verified late success with mismatched amount cannot trigger Option A", async (t) => {
  const payment = makePayment({ status: "EXPIRED" });
  const { state } = setupPaymentHarness(t, {
    payment,
    booking: makeBooking({ status: "EXPIRED" }),
    validation: makeValidation(payment, { amount: "1.00" }),
  });

  const result = await paymentService.verifyPayment({
    valId: validationId,
    transactionId,
  });

  assert.deepEqual(result, { status: "amount-mismatch" });
  assert.equal(state.updateCalls.length, 0);
  assert.equal(getPayment(state).status, "EXPIRED");
  assert.equal(getBooking(state).status, "EXPIRED");
});

test("failure callback still transitions only PENDING payments to FAILED", async (t) => {
  useTestSslCommerzCredentials(t);
  const { state } = setupPaymentHarness(t);
  const payload = signSslCommerzPayload({
    tran_id: transactionId,
    status: "FAILED",
  });

  const result = await paymentService.failPayment({ payload });

  assert.equal(result.status, "failed");
  if (result.status !== "failed") return;

  assert.equal(result.paymentId.toString(), paymentId.toString());
  assert.equal(result.bookingId.toString(), bookingId.toString());
  assert.equal(getPayment(state).status, "FAILED");
  assert.equal(getBooking(state).status, "PENDING_PAYMENT");
  assert.equal(
    state.updateCalls.filter((call) => call.collection === "bookings")
      .length,
    0,
  );

  assert.deepEqual(
    await paymentService.failPayment({ payload }),
    { status: "payment-not-pending" },
  );
  assert.equal(state.updateCalls.length, 1);
});

test("cancellation callback still transitions only PENDING payments to CANCELLED", async (t) => {
  useTestSslCommerzCredentials(t);
  const { state } = setupPaymentHarness(t);
  const payload = signSslCommerzPayload({
    tran_id: transactionId,
    status: "CANCELLED",
  });

  const result = await paymentService.cancelPayment({ payload });

  assert.equal(result.status, "cancelled");
  if (result.status !== "cancelled") return;

  assert.equal(result.paymentId.toString(), paymentId.toString());
  assert.equal(result.bookingId.toString(), bookingId.toString());
  assert.equal(getPayment(state).status, "CANCELLED");
  assert.equal(getBooking(state).status, "PENDING_PAYMENT");
  assert.equal(
    state.updateCalls.filter((call) => call.collection === "bookings")
      .length,
    0,
  );

  assert.deepEqual(
    await paymentService.cancelPayment({ payload }),
    { status: "payment-not-pending" },
  );
  assert.equal(state.updateCalls.length, 1);
});

test("unverified fail and cancel callbacks cannot mutate a pending payment", async (t) => {
  useTestSslCommerzCredentials(t);
  const { state } = setupPaymentHarness(t);

  assert.deepEqual(
    await paymentService.failPayment({ payload: { tran_id: transactionId } }),
    { status: "verification-failed" },
  );
  assert.deepEqual(
    await paymentService.cancelPayment({ payload: { tran_id: transactionId } }),
    { status: "verification-failed" },
  );
  assert.equal(state.updateCalls.length, 0);
  assert.equal(getPayment(state).status, "PENDING");
});

test("fail and cancel callbacks reject wrong status, amount, currency, store and password", async (t) => {
  useTestSslCommerzCredentials(t);
  const { state } = setupPaymentHarness(t);

  assert.deepEqual(
    await paymentService.failPayment({
      payload: signSslCommerzPayload({
        tran_id: transactionId,
        status: "CANCELLED",
      }),
    }),
    { status: "status-mismatch" },
  );
  assert.deepEqual(
    await paymentService.cancelPayment({
      payload: signSslCommerzPayload({
        tran_id: transactionId,
        status: "FAILED",
      }),
    }),
    { status: "status-mismatch" },
  );
  assert.deepEqual(
    await paymentService.failPayment({
      payload: signSslCommerzPayload({
        tran_id: transactionId,
        status: "FAILED",
        amount: "1.00",
      }),
    }),
    { status: "amount-mismatch" },
  );
  assert.deepEqual(
    await paymentService.cancelPayment({
      payload: signSslCommerzPayload({
        tran_id: transactionId,
        status: "CANCELLED",
        currency: "USD",
      }),
    }),
    { status: "currency-mismatch" },
  );
  assert.deepEqual(
    await paymentService.failPayment({
      payload: signSslCommerzPayload(
        { tran_id: transactionId, status: "FAILED" },
        { storePassword: "wrong-password" },
      ),
    }),
    { status: "verification-failed" },
  );
  assert.deepEqual(
    await paymentService.cancelPayment({
      payload: signSslCommerzPayload(
        { tran_id: transactionId, status: "CANCELLED" },
        { storeId: "other-store" },
      ),
    }),
    { status: "verification-failed" },
  );

  assert.equal(state.updateCalls.length, 0);
  assert.equal(getPayment(state).status, "PENDING");
});

test("a successful payment cannot be downgraded by verified fail or cancel callbacks", async (t) => {
  useTestSslCommerzCredentials(t);
  const payment = makePayment({
    status: "SUCCEEDED",
    providerValidationId: validationId,
  });
  const { state } = setupPaymentHarness(t, {
    payment,
    booking: makeBooking({ status: "CONFIRMED" }),
  });

  assert.deepEqual(
    await paymentService.failPayment({
      payload: signSslCommerzPayload({
        tran_id: transactionId,
        status: "FAILED",
      }),
    }),
    { status: "payment-not-pending" },
  );
  assert.deepEqual(
    await paymentService.cancelPayment({
      payload: signSslCommerzPayload({
        tran_id: transactionId,
        status: "CANCELLED",
      }),
    }),
    { status: "payment-not-pending" },
  );

  assert.equal(state.updateCalls.length, 0);
  assert.equal(getPayment(state).status, "SUCCEEDED");
  assert.equal(getBooking(state).status, "CONFIRMED");
});

test("a successful payment cannot be downgraded by a verified IPN failure or cancellation", async (t) => {
  useTestSslCommerzCredentials(t);
  const payment = makePayment({
    status: "SUCCEEDED",
    providerValidationId: validationId,
  });
  const { state } = setupPaymentHarness(t, {
    payment,
    booking: makeBooking({ status: "CONFIRMED" }),
  });

  assert.deepEqual(
    await paymentService.processIpnNotification(
      signSslCommerzPayload({ tran_id: transactionId, status: "FAILED" }),
    ),
    { status: "no-op", duplicate: true },
  );
  assert.deepEqual(
    await paymentService.processIpnNotification(
      signSslCommerzPayload({ tran_id: transactionId, status: "CANCELLED" }),
    ),
    { status: "no-op", duplicate: true },
  );

  assert.equal(state.updateCalls.length, 0);
  assert.equal(getPayment(state).status, "SUCCEEDED");
  assert.equal(getBooking(state).status, "CONFIRMED");
});

test("fail and cancel callbacks report payment-not-pending when the conditional update loses a race", async (t) => {
  useTestSslCommerzCredentials(t);
  const { state } = setupPaymentHarness(t);
  state.rejectPaymentUpdates = true;

  assert.deepEqual(
    await paymentService.failPayment({
      payload: signSslCommerzPayload({
        tran_id: transactionId,
        status: "FAILED",
      }),
    }),
    { status: "payment-not-pending" },
  );
  assert.deepEqual(
    await paymentService.cancelPayment({
      payload: signSslCommerzPayload({
        tran_id: transactionId,
        status: "CANCELLED",
      }),
    }),
    { status: "payment-not-pending" },
  );

  assert.equal(state.updateCalls.length, 2);
  assert.equal(getPayment(state).status, "PENDING");
});

test("verified success notification confirms the booking and passes signed amount/currency to verifyPayment", async (t) => {
  useTestSslCommerzCredentials(t);
  const { state } = setupPaymentHarness(t);

  const result = await paymentService.processSuccessNotification(
    signSslCommerzPayload({
      tran_id: transactionId,
      val_id: validationId,
    }),
  );

  assert.equal(result.status, "verified");
  if (result.status !== "verified") return;

  assert.equal(result.outcome, "CONFIRMED");
  assert.equal(result.duplicate, false);
  assert.equal(getPayment(state).status, "SUCCEEDED");
  assert.equal(getBooking(state).status, "CONFIRMED");
  assert.equal(state.validationCalls.length, 1);
  assert.deepEqual(state.validationCalls[0], { val_id: validationId });
});

test("success notification with invalid, missing, or tampered signature is rejected before any write", async (t) => {
  useTestSslCommerzCredentials(t);
  const { state } = setupPaymentHarness(t);
  const signed = signSslCommerzPayload({
    tran_id: transactionId,
    val_id: validationId,
  });
  const tampered = { ...signed, amount: "1.00" };
  const wrongPassword = signSslCommerzPayload(
    { tran_id: transactionId, val_id: validationId },
    { storePassword: "wrong-password" },
  );
  const wrongStore = signSslCommerzPayload(
    { tran_id: transactionId, val_id: validationId },
    { storeId: "other-store" },
  );
  const { verify_sign: _sign, verify_sign_sha2: _sha2, ...missingSignature } =
    signed;

  for (const payload of [
    tampered,
    wrongPassword,
    wrongStore,
    missingSignature,
    { tran_id: transactionId, val_id: validationId },
  ]) {
    assert.deepEqual(
      await paymentService.processSuccessNotification(payload),
      { status: "verification-failed" },
    );
  }

  assert.equal(state.updateCalls.length, 0);
  assert.equal(state.transactionCount, 0);
  assert.equal(state.validationCalls.length, 0);
  assert.equal(getPayment(state).status, "PENDING");
  assert.equal(getBooking(state).status, "PENDING_PAYMENT");
});

test("success notification accepts a SHA-256-only signature", async (t) => {
  useTestSslCommerzCredentials(t);
  const { state } = setupPaymentHarness(t);
  const { verify_sign: _sign, ...signedSha2Only } = signSslCommerzPayload({
    tran_id: transactionId,
    val_id: validationId,
  });

  const result = await paymentService.processSuccessNotification(
    signedSha2Only,
  );

  assert.equal(result.status, "verified");
  assert.equal(getBooking(state).status, "CONFIRMED");
});

test("verified success notification rejects signed amount and currency mismatches", async (t) => {
  useTestSslCommerzCredentials(t);
  const { state } = setupPaymentHarness(t);

  assert.deepEqual(
    await paymentService.processSuccessNotification(
      signSslCommerzPayload({
        tran_id: transactionId,
        val_id: validationId,
        amount: "1.00",
      }),
    ),
    { status: "amount-mismatch" },
  );
  assert.deepEqual(
    await paymentService.processSuccessNotification(
      signSslCommerzPayload({
        tran_id: transactionId,
        val_id: validationId,
        currency: "USD",
      }),
    ),
    { status: "currency-mismatch" },
  );

  assert.equal(state.validationCalls.length, 0);
  assert.equal(state.updateCalls.length, 0);
  assert.equal(getPayment(state).status, "PENDING");
});

test("verified IPN success confirms once and duplicate IPN is a no-op", async (t) => {
  useTestSslCommerzCredentials(t);
  const { state } = setupPaymentHarness(t);
  const payload = signSslCommerzPayload({
    tran_id: transactionId,
    val_id: validationId,
  });

  const first = await paymentService.processIpnNotification(payload);

  assert.equal(first.status, "verified");
  if (first.status !== "verified") return;
  assert.equal(first.outcome, "CONFIRMED");
  assert.equal(first.duplicate, false);

  const second = await paymentService.processIpnNotification(payload);

  assert.equal(second.status, "verified");
  if (second.status !== "verified") return;
  assert.equal(second.outcome, "CONFIRMED");
  assert.equal(second.duplicate, true);

  assert.equal(state.transactionCount, 1);
  assert.equal(state.validationCalls.length, 1);
  assert.equal(
    state.updateCalls.filter((call) => call.collection === "payments")
      .length,
    1,
  );
  assert.equal(
    state.updateCalls.filter((call) => call.collection === "bookings")
      .length,
    1,
  );
  assert.equal(getPayment(state).status, "SUCCEEDED");
  assert.equal(getBooking(state).status, "CONFIRMED");
});

test("IPN rejects unverified payloads and ignores verified unknown or non-terminal statuses", async (t) => {
  useTestSslCommerzCredentials(t);
  const { state } = setupPaymentHarness(t);

  assert.deepEqual(
    await paymentService.processIpnNotification({
      tran_id: transactionId,
      status: "VALID",
      val_id: validationId,
      amount: "250.00",
      currency: "BDT",
    }),
    { status: "verification-failed" },
  );

  assert.deepEqual(
    await paymentService.processIpnNotification(
      signSslCommerzPayload({
        tran_id: transactionId,
        status: "EXPIRED",
        val_id: "",
      }),
    ),
    { status: "no-op", duplicate: false },
  );

  assert.deepEqual(
    await paymentService.processIpnNotification(
      signSslCommerzPayload({
        tran_id: "UNKNOWN-TRANSACTION",
        status: "VALID",
        val_id: validationId,
      }),
    ),
    { status: "no-op", duplicate: false },
  );

  assert.equal(state.updateCalls.length, 0);
  assert.equal(state.transactionCount, 0);
  assert.equal(state.validationCalls.length, 0);
  assert.equal(getPayment(state).status, "PENDING");
});

test("verified IPN failure transitions only pending payments once", async (t) => {
  useTestSslCommerzCredentials(t);
  const { state } = setupPaymentHarness(t);
  const payload = signSslCommerzPayload({
    tran_id: transactionId,
    status: "FAILED",
  });

  assert.deepEqual(
    await paymentService.processIpnNotification(payload),
    { status: "no-op", duplicate: false },
  );
  assert.equal(getPayment(state).status, "FAILED");

  assert.deepEqual(
    await paymentService.processIpnNotification(payload),
    { status: "no-op", duplicate: true },
  );
  assert.equal(state.updateCalls.length, 1);
});

test("verified IPN cancellation transitions only pending payments once", async (t) => {
  useTestSslCommerzCredentials(t);
  const { state } = setupPaymentHarness(t);
  const payload = signSslCommerzPayload({
    tran_id: transactionId,
    status: "CANCELLED",
  });

  assert.deepEqual(
    await paymentService.processIpnNotification(payload),
    { status: "no-op", duplicate: false },
  );
  assert.equal(getPayment(state).status, "CANCELLED");
  assert.equal(state.updateCalls.length, 1);

  assert.deepEqual(
    await paymentService.processIpnNotification(payload),
    { status: "no-op", duplicate: true },
  );
  assert.equal(state.updateCalls.length, 1);
});

test("verified IPN with invalid signed payload fields is rejected without writes", async (t) => {
  useTestSslCommerzCredentials(t);
  const { state } = setupPaymentHarness(t);

  assert.deepEqual(
    await paymentService.processIpnNotification(
      signSslCommerzPayload({
        tran_id: transactionId,
        status: "VALID",
        val_id: "",
      }),
    ),
    { status: "invalid-payload" },
  );
  assert.deepEqual(
    await paymentService.processIpnNotification(
      signSslCommerzPayload({
        tran_id: transactionId,
        status: "VALID",
        val_id: validationId,
        amount: "",
      }),
    ),
    { status: "invalid-payload" },
  );

  assert.equal(state.updateCalls.length, 0);
  assert.equal(state.validationCalls.length, 0);
});

test("IPN success transaction failure rolls back so retries remain safe", async (t) => {
  useTestSslCommerzCredentials(t);
  const { state } = setupPaymentHarness(t);
  state.rejectPaymentUpdates = true;

  await assert.rejects(
    paymentService.processIpnNotification(
      signSslCommerzPayload({
        tran_id: transactionId,
        val_id: validationId,
      }),
    ),
    /Payment confirmation failed/,
  );

  assert.equal(getPayment(state).status, "PENDING");
  assert.equal(getBooking(state).status, "PENDING_PAYMENT");
});

function fakeResultCursor<T>(docs: T[]): FindCursor<T> {
  const cursor = {
    sort(_value: unknown) {
      return cursor;
    },
    skip(_value: number) {
      return cursor;
    },
    limit(_value: number) {
      return cursor;
    },
    toArray: async () => docs,
  };

  return cursor as unknown as FindCursor<T>;
}

function makeTrain(): Train {
  return {
    _id: trainId,
    name: "Subarna Express",
    number: "701",
    origin: "Dhaka",
    destination: "Chattogram",
    departureTime: "07:00",
    arrivalTime: "12:00",
    timezone: "Asia/Dhaka",
    fare: { amountMinor: 12500, currency: "BDT" },
    status: "ACTIVE",
    capacity: 100,
    confirmedCount: 4,
    createdAt: "2026-12-20T10:00:00.000Z",
    updatedAt: "2026-12-20T10:00:00.000Z",
  };
}

test("passenger payment history attaches the refund notice only to SUCCEEDED payments for PAID_UNCONFIRMED bookings", async (t) => {
  const confirmedBookingId = new ObjectId(
    "691f1c2a4f8e5b00123456ab",
  );
  const paidUnconfirmedBooking = makeBooking({
    _id: bookingId,
    status: "PAID_UNCONFIRMED",
    coachKey: "A",
    coachLabel: "A",
  });
  const confirmedBooking = makeBooking({
    _id: confirmedBookingId,
    status: "CONFIRMED",
  });

  const succeededLate = makePayment({
    _id: new ObjectId("691f1c2a4f8e5b00123456b1"),
    bookingId,
    status: "SUCCEEDED",
    providerValidationId: validationId,
  });
  const succeededConfirmed = makePayment({
    _id: new ObjectId("691f1c2a4f8e5b00123456b2"),
    bookingId: confirmedBookingId,
    status: "SUCCEEDED",
    providerValidationId: validationId,
  });
  const nonSucceededPayments = (
    ["FAILED", "CANCELLED", "PENDING", "EXPIRED"] as const
  ).map((status, index) =>
    makePayment({
      _id: new ObjectId(`691f1c2a4f8e5b00123456c${index}`),
      bookingId,
      status,
    }),
  );
  const payments = [
    succeededLate,
    ...nonSucceededPayments,
    succeededConfirmed,
  ];

  t.mock.method(bookingCollection, "find", () =>
    fakeResultCursor<Booking>([
      paidUnconfirmedBooking,
      confirmedBooking,
    ]),
  );
  t.mock.method(paymentsCollection, "find", () =>
    fakeResultCursor<Payment>(payments),
  );
  t.mock.method(
    paymentsCollection,
    "countDocuments",
    async () => payments.length,
  );
  t.mock.method(paymentsCollection, "aggregate", () =>
    ({
      toArray: async () => [
        {
          _id: null,
          successfulCount: 2,
          successfulAmountMinor: Long.fromNumber(50000),
        },
      ],
    }) as unknown as ReturnType<typeof paymentsCollection.aggregate>,
  );
  t.mock.method(trainCollection, "find", () =>
    fakeResultCursor<Train>([makeTrain()]),
  );

  const result = await paymentService.getMyPayments(
    passengerId,
    1,
    20,
  );

  assert.equal(result.total, payments.length);
  assert.equal(
    result.items.filter((item) => item.notice !== null).length,
    1,
  );

  const itemsById = new Map(
    result.items.map((item) => [item.id, item]),
  );

  const lateItem = itemsById.get(succeededLate._id.toString());
  assert.ok(lateItem);
  assert.equal(lateItem.status, "SUCCEEDED");
  assert.equal(lateItem.bookingStatus, "PAID_UNCONFIRMED");
  assert.equal(lateItem.coachLabel, "A");
  assert.equal(lateItem.notice, PAID_UNCONFIRMED_NOTICE);

  const confirmedItem = itemsById.get(succeededConfirmed._id.toString());
  assert.equal(confirmedItem?.coachLabel, null);

  for (const payment of [
    ...nonSucceededPayments,
    succeededConfirmed,
  ]) {
    const item = itemsById.get(payment._id.toString());
    assert.ok(item);
    assert.equal(item.notice, null);
  }

  for (const payment of nonSucceededPayments) {
    const item = itemsById.get(payment._id.toString());
    assert.equal(item?.bookingStatus, "PAID_UNCONFIRMED");
  }
});
