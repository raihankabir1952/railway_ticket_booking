import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import {
  ObjectId,
  type ClientSession,
  type FindCursor,
} from "mongodb";
import { client } from "../../config/db.ts";
import {
  bookingCollection,
  bookingLocksCollection,
  type Booking,
} from "../booking/booking.model.ts";
import bookingService from "../booking/booking.service.ts";
import {
  stationCollection,
  type Station,
} from "../station/station.model.ts";
import {
  trainCollection,
  type Train,
} from "../train/train.model.ts";
import coachInventoryController from "./coach-inventory.controller.ts";
import {
  coachInventoryCollection,
  coachInventoryId,
  ensureCoachInventoryIndexes,
  normalizeCoachLabel,
  type CoachInventoryRecord,
} from "./coach-inventory.model.ts";
import coachInventoryService, {
  resolveEffectiveDateCapacity,
} from "./coach-inventory.service.ts";
import availabilityService from "./availability.service.ts";

const trainId = "691f1c2a4f8e5b0012345678";
const operatorId = "operator-user-id";
const journeyDate = "2026-12-24";
const nextJourneyDate = "2026-12-25";
const bookingReferenceDate = new Date("2026-12-24T10:00:00.000Z");

const fromStation = {
  _id: new ObjectId("691f1c2a4f8e5b0012345601"),
  name: "Dhaka",
  code: "DHK",
  division: "Dhaka",
  isActive: true,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
} as Station;

const toStation = {
  _id: new ObjectId("691f1c2a4f8e5b0012345602"),
  name: "Dinajpur",
  code: "DNP",
  division: "Rangpur",
  isActive: true,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
} as Station;

function fakeCursor<T>(docs: T[]): FindCursor<T> {
  return {
    toArray: async () => docs,
  } as unknown as FindCursor<T>;
}

function makeTrain(overrides: Partial<Train> = {}): Train {
  return {
    _id: trainId,
    name: "Subarna Express",
    number: "701",
    origin: "Dhaka",
    destination: "Dinajpur",
    departureTime: "07:00",
    arrivalTime: "13:00",
    timezone: "Asia/Dhaka",
    fare: { amountMinor: 50000, currency: "BDT" },
    status: "ACTIVE",
    operatorId,
    coaches: [
      { label: "A", seatCapacity: 40 },
      { label: "B", seatCapacity: 40 },
      { label: "C", seatCapacity: 50 },
    ],
    capacity: 130,
    confirmedCount: 0,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

function makeBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    _id: new ObjectId("691f1c2a4f8e5b00123456aa"),
    passengerId: "691f1c2a4f8e5b00123456c0",
    trainId,
    fromStationId: fromStation._id,
    fromStationName: fromStation.name,
    fromStopIndex: 0,
    toStationId: toStation._id,
    toStationName: toStation.name,
    toStopIndex: 1,
    journeyDate,
    quantity: 1,
    farePerTicketMinor: 50000,
    totalFareMinor: 50000,
    status: "CONFIRMED",
    expiresAt: new Date("2030-01-01T00:00:00.000Z"),
    createdAt: new Date("2026-12-01T10:00:00.000Z"),
    updatedAt: new Date("2026-12-01T10:00:00.000Z"),
    ...overrides,
  };
}

function makeInventoryRecord(
  overrides: Partial<CoachInventoryRecord> = {},
): CoachInventoryRecord {
  const coachLabel = overrides.coachLabel ?? "A";
  const coachKey = overrides.coachKey ?? normalizeCoachLabel(coachLabel);
  const recordJourneyDate = overrides.journeyDate ?? journeyDate;
  return {
    _id: coachInventoryId(trainId, recordJourneyDate, coachKey),
    trainId,
    journeyDate: recordJourneyDate,
    coachLabel,
    coachKey,
    capacity: 40,
    createdAt: new Date("2026-12-01T10:00:00.000Z"),
    updatedAt: new Date("2026-12-01T10:00:00.000Z"),
    ...overrides,
  };
}

function makeFakeSession(): ClientSession {
  const session = {
    withTransaction: async (callback: () => Promise<unknown>) => callback(),
    endSession: async () => {},
  } as unknown as ClientSession;
  return session;
}

function mockTransaction(t: TestContext) {
  const session = makeFakeSession();
  t.mock.method(client, "startSession", () => session);
  return session;
}

function mockUpsertMocks(t: TestContext) {
  const updateOne = t.mock.method(
    coachInventoryCollection,
    "updateOne",
    async () => ({
      acknowledged: true,
      matchedCount: 1,
      modifiedCount: 1,
      upsertedCount: 0,
      upsertedId: null,
    }),
  );
  return updateOne;
}

test("creates date-wise inventory for multiple coaches with unique keys", async (t) => {
  const train = makeTrain();
  const findTrain = t.mock.method(trainCollection, "findOne", async () => train);
  mockTransaction(t);
  const lockUpdate = t.mock.method(
    bookingLocksCollection,
    "updateOne",
    async () => ({
      acknowledged: true,
      matchedCount: 1,
      modifiedCount: 0,
      upsertedCount: 0,
      upsertedId: null,
    }),
  );
  t.mock.method(coachInventoryCollection, "find", () =>
    fakeCursor<CoachInventoryRecord>([]),
  );
  t.mock.method(bookingCollection, "find", () =>
    fakeCursor<Booking>([]),
  );
  const inventoryUpdate = mockUpsertMocks(t);

  const result = await coachInventoryService.updateDateInventory(
    trainId,
    operatorId,
    journeyDate,
    {
      coaches: [
        { label: "A", capacity: 40 },
        { label: "B", capacity: 30 },
        { label: "C", capacity: 0 },
      ],
    },
  );

  assert.deepEqual(findTrain.mock.calls[0]?.arguments[0], {
    _id: trainId,
    operatorId,
  });
  assert.equal(result.status, "success");
  if (result.status !== "success") return;

  assert.equal(result.summary.journeyDate, journeyDate);
  assert.equal(result.summary.totalCapacity, 70);
  assert.equal(result.summary.defaultTotalCapacity, 130);
  assert.equal(result.summary.availableSeats, 70);
  assert.deepEqual(
    result.summary.coaches.map((coach) => [
      coach.label,
      coach.defaultCapacity,
      coach.capacity,
      coach.isOverride,
    ]),
    [
      ["A", 40, 40, true],
      ["B", 40, 30, true],
      ["C", 50, 0, true],
    ],
  );

  assert.equal(lockUpdate.mock.callCount(), 2);
  assert.equal(inventoryUpdate.mock.callCount(), 3);

  const writtenIds = inventoryUpdate.mock.calls.map(
    (call) => (call.arguments[0] as { _id: string })._id,
  );
  assert.deepEqual(writtenIds, [
    coachInventoryId(trainId, journeyDate, "A"),
    coachInventoryId(trainId, journeyDate, "B"),
    coachInventoryId(trainId, journeyDate, "C"),
  ]);
  assert.equal(new Set(writtenIds).size, 3);

  for (const call of inventoryUpdate.mock.calls) {
    const update = call.arguments[1] as {
      $set?: Record<string, unknown>;
      $setOnInsert?: Record<string, unknown>;
    };
    const options = call.arguments[2] as { upsert?: boolean };
    assert.equal(options.upsert, true);
    assert.equal(update.$set?.trainId, trainId);
    assert.equal(update.$set?.journeyDate, journeyDate);
    assert.ok(update.$setOnInsert?.createdAt instanceof Date);
  }
});

test("rejects duplicate coach labels and prevents duplicate inventory records", async (t) => {
  const updateOne = mockUpsertMocks(t);
  const startSession = t.mock.method(client, "startSession", () => {
    throw new Error("Transaction should not start for invalid input.");
  });

  assert.deepEqual(
    await coachInventoryService.updateDateInventory(
      trainId,
      operatorId,
      journeyDate,
      {
        coaches: [
          { label: "A", capacity: 20 },
          { label: "a", capacity: 10 },
        ],
      },
    ),
    {
      status: "invalid-input",
      message: "Duplicate coach labels are not allowed.",
    },
  );
  assert.equal(updateOne.mock.callCount(), 0);
  assert.equal(startSession.mock.callCount(), 0);

  assert.equal(
    coachInventoryId(trainId, journeyDate, "A"),
    coachInventoryId(trainId, journeyDate, "A"),
  );
  assert.notEqual(
    coachInventoryId(trainId, journeyDate, "A"),
    coachInventoryId(trainId, nextJourneyDate, "A"),
  );
  assert.notEqual(
    coachInventoryId(trainId, journeyDate, "A"),
    coachInventoryId(trainId, journeyDate, "B"),
  );
});

test("defines a unique train/date/coach index", async (t) => {
  const createIndexes = t.mock.method(
    coachInventoryCollection,
    "createIndexes",
    async () => [],
  );

  await ensureCoachInventoryIndexes();

  const specs = createIndexes.mock.calls[0]?.arguments[0] as Array<{
    key: Record<string, number>;
    name: string;
    unique?: boolean;
  }>;
  assert.ok(
    specs.some(
      (spec) =>
        spec.name === "uniq_train_date_coach" &&
        spec.unique === true &&
        spec.key.trainId === 1 &&
        spec.key.journeyDate === 1 &&
        spec.key.coachKey === 1,
    ),
  );
});

test("rejects capacities above the coach default and validates capacity values", async (t) => {
  const findTrain = t.mock.method(trainCollection, "findOne", async () =>
    makeTrain(),
  );
  const startSession = t.mock.method(client, "startSession", () => {
    throw new Error("Transaction should not start for invalid input.");
  });
  const updateOne = mockUpsertMocks(t);

  assert.deepEqual(
    await coachInventoryService.updateDateInventory(
      trainId,
      operatorId,
      journeyDate,
      { coaches: [{ label: "A", capacity: 41 }] },
    ),
    {
      status: "invalid-input",
      message: "Capacity for coach A cannot exceed its default capacity of 40.",
    },
  );

  for (const capacity of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.deepEqual(
      await coachInventoryService.updateDateInventory(
        trainId,
        operatorId,
        journeyDate,
        { coaches: [{ label: "A", capacity }] },
      ),
      {
        status: "invalid-input",
        message: "Each coach capacity must be a non-negative integer.",
      },
    );
  }

  assert.deepEqual(
    await coachInventoryService.updateDateInventory(
      trainId,
      operatorId,
      journeyDate,
      { coaches: [{ label: "Z", capacity: 10 }] },
    ),
    {
      status: "invalid-input",
      message: "Coach 'Z' does not exist on this train.",
    },
  );

  assert.equal(findTrain.mock.callCount(), 2);
  assert.equal(startSession.mock.callCount(), 0);
  assert.equal(updateOne.mock.callCount(), 0);
});

test("allows zero capacity and keeps capacity independent across journey dates", async (t) => {
  const train = makeTrain();
  const records: CoachInventoryRecord[] = [
    makeInventoryRecord({ coachLabel: "A", capacity: 30 }),
    makeInventoryRecord({ coachLabel: "C", capacity: 0 }),
    makeInventoryRecord({
      coachLabel: "A",
      journeyDate: nextJourneyDate,
      capacity: 10,
    }),
    makeInventoryRecord({
      coachLabel: "B",
      journeyDate: nextJourneyDate,
      capacity: 0,
    }),
  ];

  t.mock.method(coachInventoryCollection, "find", (filter: unknown) => {
    const { journeyDate: filterDate } = filter as { journeyDate: string };
    return fakeCursor(
      records.filter((record) => record.journeyDate === filterDate),
    );
  });

  const firstDate = await resolveEffectiveDateCapacity(train, journeyDate);
  assert.equal(firstDate.totalCapacity, 70);
  assert.deepEqual(
    firstDate.coaches.map((coach) => coach.capacity),
    [30, 40, 0],
  );

  const secondDate = await resolveEffectiveDateCapacity(
    train,
    nextJourneyDate,
  );
  assert.equal(secondDate.totalCapacity, 60);
  assert.deepEqual(
    secondDate.coaches.map((coach) => coach.capacity),
    [10, 0, 50],
  );

  const untouchedDate = await resolveEffectiveDateCapacity(
    train,
    "2026-12-26",
  );
  assert.equal(untouchedDate.totalCapacity, 130);
  assert.deepEqual(
    untouchedDate.coaches.map((coach) => coach.capacity),
    [40, 40, 50],
  );
});

test("clamps stored overrides to the current coach default capacity", async (t) => {
  const train = makeTrain({
    coaches: [{ label: "A", seatCapacity: 25 }],
    capacity: 25,
  });
  t.mock.method(coachInventoryCollection, "find", () =>
    fakeCursor([makeInventoryRecord({ coachLabel: "A", capacity: 40 })]),
  );

  const effective = await resolveEffectiveDateCapacity(train, journeyDate);
  assert.equal(effective.totalCapacity, 25);
  assert.equal(effective.coaches[0]?.capacity, 25);
});

test("prevents reducing total capacity below confirmed and active reserved seats", async (t) => {
  const train = makeTrain({
    coaches: [
      { label: "A", seatCapacity: 40 },
      { label: "B", seatCapacity: 40 },
    ],
    capacity: 80,
  });
  const now = new Date();
  const activeHoldExpiry = new Date(now.getTime() + 10 * 60 * 1000);
  const expiredHoldExpiry = new Date(now.getTime() - 60 * 1000);
  const bookings = [
    makeBooking({ quantity: 30, status: "CONFIRMED" }),
    makeBooking({
      _id: new ObjectId("691f1c2a4f8e5b00123456ab"),
      quantity: 20,
      status: "PENDING_PAYMENT",
      expiresAt: activeHoldExpiry,
    }),
    makeBooking({
      _id: new ObjectId("691f1c2a4f8e5b00123456ac"),
      quantity: 50,
      status: "PENDING_PAYMENT",
      expiresAt: expiredHoldExpiry,
    }),
    makeBooking({
      _id: new ObjectId("691f1c2a4f8e5b00123456ad"),
      quantity: 50,
      status: "CANCELLED",
    }),
  ];

  t.mock.method(trainCollection, "findOne", async () => train);
  mockTransaction(t);
  t.mock.method(bookingLocksCollection, "updateOne", async () => ({
    acknowledged: true,
    matchedCount: 1,
    modifiedCount: 0,
    upsertedCount: 0,
    upsertedId: null,
  }));
  t.mock.method(coachInventoryCollection, "find", () =>
    fakeCursor<CoachInventoryRecord>([]),
  );
  t.mock.method(bookingCollection, "find", () =>
    fakeCursor<Booking>(bookings),
  );
  const inventoryUpdate = mockUpsertMocks(t);

  const blocked = await coachInventoryService.updateDateInventory(
    trainId,
    operatorId,
    journeyDate,
    {
      coaches: [
        { label: "A", capacity: 10 },
        { label: "B", capacity: 30 },
      ],
    },
  );

  assert.deepEqual(blocked, {
    status: "capacity-conflict",
    journeyDate,
    requiredCapacity: 50,
    requestedCapacity: 40,
  });
  assert.equal(inventoryUpdate.mock.callCount(), 0);

  const allowed = await coachInventoryService.updateDateInventory(
    trainId,
    operatorId,
    journeyDate,
    {
      coaches: [
        { label: "A", capacity: 10 },
        { label: "B", capacity: 40 },
      ],
    },
  );

  assert.equal(allowed.status, "success");
  if (allowed.status !== "success") return;
  assert.equal(allowed.summary.totalCapacity, 50);
  assert.equal(allowed.summary.confirmedSeats, 30);
  assert.equal(allowed.summary.reservedSeats, 20);
  assert.equal(allowed.summary.occupiedSeats, 50);
  assert.equal(allowed.summary.availableSeats, 0);
  assert.equal(inventoryUpdate.mock.callCount(), 2);
});

test("loads date-wise inventory for a range with demand totals", async (t) => {
  const train = makeTrain({
    coaches: [
      { label: "A", seatCapacity: 40 },
      { label: "B", seatCapacity: 40 },
    ],
    capacity: 80,
  });
  const now = new Date();
  t.mock.method(trainCollection, "findOne", async () => train);
  t.mock.method(coachInventoryCollection, "find", (filter: unknown) => {
    const query = filter as { trainId: string; journeyDate: { $in: string[] } };
    assert.equal(query.trainId, trainId);
    assert.deepEqual(query.journeyDate.$in, [journeyDate, nextJourneyDate]);
    return fakeCursor([
      makeInventoryRecord({ coachLabel: "A", capacity: 25 }),
    ]);
  });
  const bookingFind = t.mock.method(
    bookingCollection,
    "find",
    (filter: unknown) => {
      const query = filter as {
        trainId: string;
        journeyDate: { $in: string[] };
        $or: unknown[];
      };
      assert.equal(query.trainId, trainId);
      assert.deepEqual(query.journeyDate.$in, [
        journeyDate,
        nextJourneyDate,
      ]);
      assert.equal(query.$or.length, 2);
      return fakeCursor([
        makeBooking({ quantity: 5, status: "CONFIRMED" }),
        makeBooking({
          _id: new ObjectId("691f1c2a4f8e5b00123456ae"),
          quantity: 3,
          status: "PENDING_PAYMENT",
          expiresAt: new Date(now.getTime() + 10 * 60 * 1000),
        }),
      ]);
    },
  );

  const result = await coachInventoryService.getTrainInventory(
    trainId,
    operatorId,
    { from: journeyDate, to: nextJourneyDate },
  );

  assert.equal(result.status, "success");
  if (result.status !== "success") return;
  assert.equal(result.legacy, false);
  assert.equal(result.days.length, 2);
  assert.equal(result.days[0]?.totalCapacity, 65);
  assert.equal(result.days[0]?.confirmedSeats, 5);
  assert.equal(result.days[0]?.reservedSeats, 3);
  assert.equal(result.days[0]?.occupiedSeats, 8);
  assert.equal(result.days[0]?.availableSeats, 57);
  assert.equal(result.days[1]?.totalCapacity, 80);
  assert.equal(result.days[1]?.occupiedSeats, 0);
  assert.equal(bookingFind.mock.callCount(), 1);
});

test("rejects inventory updates and queries for trains not owned by the Operator", async (t) => {
  const findTrain = t.mock.method(trainCollection, "findOne", async () => null);
  const startSession = t.mock.method(client, "startSession", () => {
    throw new Error("Transaction should not start for a missing train.");
  });
  const inventoryFind = t.mock.method(coachInventoryCollection, "find", () => {
    throw new Error("Inventory should not be queried for a missing train.");
  });
  const bookingFind = t.mock.method(bookingCollection, "find", () => {
    throw new Error("Bookings should not be queried for a missing train.");
  });

  assert.deepEqual(
    await coachInventoryService.updateDateInventory(
      trainId,
      "another-operator",
      journeyDate,
      { coaches: [{ label: "A", capacity: 10 }] },
    ),
    { status: "not-found" },
  );
  assert.deepEqual(
    await coachInventoryService.getTrainInventory(
      trainId,
      "another-operator",
      { from: journeyDate, to: journeyDate },
    ),
    { status: "not-found" },
  );

  assert.deepEqual(findTrain.mock.calls[0]?.arguments[0], {
    _id: trainId,
    operatorId: "another-operator",
  });
  assert.equal(startSession.mock.callCount(), 0);
  assert.equal(inventoryFind.mock.callCount(), 0);
  assert.equal(bookingFind.mock.callCount(), 0);
});

test("requires an Operator session in inventory controllers", async (t) => {
  const serviceCall = t.mock.method(
    coachInventoryService,
    "getTrainInventory",
    async () => ({ status: "not-found" as const }),
  );

  const makeResponse = () => {
    const response = {
      locals: {},
      statusCode: 0,
      body: undefined as unknown,
      status(code: number) {
        response.statusCode = code;
        return response;
      },
      json(payload: unknown) {
        response.body = payload;
        return response;
      },
    };
    return response;
  };

  const unauthenticated = makeResponse();
  await coachInventoryController.getTrainInventory(
    { params: { id: trainId }, query: {} } as never,
    unauthenticated as never,
  );
  assert.equal(unauthenticated.statusCode, 401);
  assert.equal(serviceCall.mock.callCount(), 0);

  const admin = makeResponse();
  admin.locals = { trainCreator: { id: "admin-id", role: "ADMIN" } };
  await coachInventoryController.getTrainInventory(
    { params: { id: trainId }, query: {} } as never,
    admin as never,
  );
  assert.equal(admin.statusCode, 403);
  assert.equal(serviceCall.mock.callCount(), 0);
});

test("rejects invalid dates and inventory ranges", async (t) => {
  const findTrain = t.mock.method(trainCollection, "findOne", async () =>
    makeTrain(),
  );

  assert.deepEqual(
    await coachInventoryService.updateDateInventory(
      trainId,
      operatorId,
      "2026-02-30",
      { coaches: [{ label: "A", capacity: 10 }] },
    ),
    {
      status: "invalid-input",
      message: "journeyDate must be a valid date in YYYY-MM-DD format.",
    },
  );
  assert.deepEqual(
    await coachInventoryService.getTrainInventory(trainId, operatorId, {
      from: "2026-12-31",
      to: "2026-12-24",
    }),
    {
      status: "invalid-input",
      message: "from must be on or before to.",
    },
  );
  assert.deepEqual(
    await coachInventoryService.getTrainInventory("not-an-object-id", operatorId),
    { status: "invalid-id" },
  );
  assert.equal(findTrain.mock.callCount(), 0);
});

test("keeps legacy trains without coaches working from train capacity", async (t) => {
  const legacyTrain = makeTrain({ coaches: undefined, capacity: 100 });
  t.mock.method(trainCollection, "findOne", async () => legacyTrain);
  const inventoryFind = t.mock.method(
    coachInventoryCollection,
    "find",
    () => {
      throw new Error(
        "Legacy trains should not query coach inventory records.",
      );
    },
  );
  t.mock.method(bookingCollection, "find", () =>
    fakeCursor([makeBooking({ quantity: 10, status: "CONFIRMED" })]),
  );

  assert.deepEqual(
    await coachInventoryService.updateDateInventory(
      trainId,
      operatorId,
      journeyDate,
      { coaches: [{ label: "A", capacity: 10 }] },
    ),
    {
      status: "invalid-input",
      message:
        "Legacy trains without coach configuration cannot have date-wise coach inventory. Edit the train to add coaches first.",
    },
  );

  const range = await coachInventoryService.getTrainInventory(
    trainId,
    operatorId,
    { from: journeyDate, to: journeyDate },
  );
  assert.equal(range.status, "success");
  if (range.status !== "success") return;
  assert.equal(range.legacy, true);
  assert.deepEqual(range.train.coaches, []);
  assert.equal(range.days[0]?.totalCapacity, 100);
  assert.equal(range.days[0]?.confirmedSeats, 10);
  assert.equal(range.days[0]?.availableSeats, 90);
  assert.equal(inventoryFind.mock.callCount(), 0);

  const effective = await resolveEffectiveDateCapacity(
    legacyTrain,
    journeyDate,
  );
  assert.equal(effective.totalCapacity, 100);
  assert.equal(inventoryFind.mock.callCount(), 0);
});

test("availability uses date-specific capacity and excludes expired holds", async (t) => {
  const train = makeTrain({
    coaches: [
      { label: "A", seatCapacity: 40 },
      { label: "B", seatCapacity: 40 },
    ],
    capacity: 80,
  });
  const now = new Date();
  t.mock.method(trainCollection, "findOne", async () => train);
  t.mock.method(stationCollection, "find", () => ({
    toArray: async () => [fromStation, toStation],
  }));
  const bookings = [
    makeBooking({ quantity: 5, status: "CONFIRMED" }),
    makeBooking({
      _id: new ObjectId("691f1c2a4f8e5b00123456af"),
      quantity: 3,
      status: "PENDING_PAYMENT",
      expiresAt: new Date(now.getTime() + 10 * 60 * 1000),
    }),
    makeBooking({
      _id: new ObjectId("691f1c2a4f8e5b00123456b0"),
      quantity: 4,
      status: "PENDING_PAYMENT",
      expiresAt: new Date(now.getTime() - 60 * 1000),
    }),
  ];
  t.mock.method(bookingCollection, "find", () =>
    fakeCursor<Booking>(bookings),
  );
  t.mock.method(coachInventoryCollection, "find", () =>
    fakeCursor([
      makeInventoryRecord({ coachLabel: "A", capacity: 10 }),
      makeInventoryRecord({ coachLabel: "B", capacity: 0 }),
    ]),
  );

  const result = await availabilityService.getAvailability({
    trainId,
    fromStation: "Dhaka",
    toStation: "Dinajpur",
    journeyDate,
  });

  assert.deepEqual(result, {
    status: "success",
    capacity: 10,
    bookedSeats: 8,
    availableSeats: 2,
    coaches: [
      {
        key: "A",
        label: "A",
        capacity: 10,
        bookedSeats: 8,
        availableSeats: 2,
      },
      {
        key: "B",
        label: "B",
        capacity: 0,
        bookedSeats: 8,
        availableSeats: 0,
      },
    ],
    journeyDate,
    fromStation: "Dhaka",
    toStation: "Dinajpur",
  });
});

test("availability allows zero date capacity and keeps legacy capacity fallback", async (t) => {
  const legacyTrain = makeTrain({ coaches: undefined, capacity: 50 });
  t.mock.method(trainCollection, "findOne", async () => legacyTrain);
  t.mock.method(stationCollection, "find", () => ({
    toArray: async () => [fromStation, toStation],
  }));
  t.mock.method(bookingCollection, "find", () =>
    fakeCursor<Booking>([]),
  );
  const inventoryFind = t.mock.method(
    coachInventoryCollection,
    "find",
    () => {
      throw new Error("Legacy availability should not query inventory.");
    },
  );

  const legacyAvailability = await availabilityService.getAvailability({
    trainId,
    fromStation: "Dhaka",
    toStation: "Dinajpur",
    journeyDate,
  });
  assert.equal(legacyAvailability.status, "success");
  if (legacyAvailability.status !== "success") return;
  assert.equal(legacyAvailability.capacity, 50);
  assert.equal(legacyAvailability.availableSeats, 50);
  assert.equal(inventoryFind.mock.callCount(), 0);

  const trainWithCoaches = makeTrain({
    coaches: [{ label: "A", seatCapacity: 20 }],
    capacity: 20,
  });
  t.mock.method(trainCollection, "findOne", async () => trainWithCoaches);
  t.mock.method(coachInventoryCollection, "find", () =>
    fakeCursor([
      makeInventoryRecord({ coachLabel: "A", capacity: 0 }),
    ]),
  );

  const zeroAvailability = await availabilityService.getAvailability({
    trainId,
    fromStation: "Dhaka",
    toStation: "Dinajpur",
    journeyDate,
  });
  assert.equal(zeroAvailability.status, "success");
  if (zeroAvailability.status !== "success") return;
  assert.equal(zeroAvailability.capacity, 0);
  assert.equal(zeroAvailability.availableSeats, 0);
});

test("booking creation enforces date-specific capacity inside the transaction", async (t) => {
  const train = makeTrain({
    coaches: [
      { label: "A", seatCapacity: 40 },
      { label: "B", seatCapacity: 40 },
    ],
    capacity: 80,
  });
  t.mock.method(trainCollection, "findOne", async () => train);
  t.mock.method(stationCollection, "find", () => ({
    toArray: async () => [fromStation, toStation],
  }));
  t.mock.method(bookingCollection, "updateMany", async () => ({
    acknowledged: true,
    matchedCount: 0,
    modifiedCount: 0,
  }));
  const bookingFind = t.mock.method(
    bookingCollection,
    "find",
    () =>
      fakeCursor<Booking>([
        makeBooking({ quantity: 2, status: "CONFIRMED" }),
      ]),
  );
  t.mock.method(coachInventoryCollection, "find", () =>
    fakeCursor([
      makeInventoryRecord({ coachLabel: "A", capacity: 4 }),
      makeInventoryRecord({ coachLabel: "B", capacity: 0 }),
    ]),
  );
  mockTransaction(t);
  const lockUpdate = t.mock.method(
    bookingLocksCollection,
    "updateOne",
    async () => ({
      acknowledged: true,
      matchedCount: 1,
      modifiedCount: 0,
      upsertedCount: 0,
      upsertedId: null,
    }),
  );
  const insertOne = t.mock.method(
    bookingCollection,
    "insertOne",
    async () => ({
      acknowledged: true,
      insertedId: new ObjectId(),
    }),
  );

  const blocked = await bookingService.createBooking(
    {
      passengerId: "691f1c2a4f8e5b00123456c0",
      trainId,
      fromStation: "Dhaka",
      toStation: "Dinajpur",
      journeyDate,
      quantity: 3,
      coachKey: "A",
    },
    bookingReferenceDate,
  );
  assert.deepEqual(blocked, { status: "not-enough-seats" });
  assert.equal(insertOne.mock.callCount(), 0);

  const allowed = await bookingService.createBooking(
    {
      passengerId: "691f1c2a4f8e5b00123456c0",
      trainId,
      fromStation: "Dhaka",
      toStation: "Dinajpur",
      journeyDate,
      quantity: 2,
      coachKey: "A",
    },
    bookingReferenceDate,
  );
  assert.equal(allowed.status, "success");
  if (allowed.status !== "success") return;
  assert.equal(allowed.booking.quantity, 2);
  assert.equal(allowed.booking.status, "PENDING_PAYMENT");
  assert.equal(insertOne.mock.callCount(), 1);
  assert.equal(lockUpdate.mock.callCount(), 4);
  assert.ok(bookingFind.mock.callCount() >= 2);
});

test("legacy booking creation continues to use train capacity without inventory records", async (t) => {
  const legacyTrain = makeTrain({ coaches: undefined, capacity: 10 });
  t.mock.method(trainCollection, "findOne", async () => legacyTrain);
  t.mock.method(stationCollection, "find", () => ({
    toArray: async () => [fromStation, toStation],
  }));
  t.mock.method(bookingCollection, "updateMany", async () => ({
    acknowledged: true,
    matchedCount: 0,
    modifiedCount: 0,
  }));
  t.mock.method(bookingCollection, "find", () =>
    fakeCursor<Booking>([makeBooking({ quantity: 9 })]),
  );
  const inventoryFind = t.mock.method(
    coachInventoryCollection,
    "find",
    () => {
      throw new Error("Legacy booking should not query coach inventory.");
    },
  );
  mockTransaction(t);
  t.mock.method(bookingLocksCollection, "updateOne", async () => ({
    acknowledged: true,
    matchedCount: 1,
    modifiedCount: 0,
    upsertedCount: 0,
    upsertedId: null,
  }));
  const insertOne = t.mock.method(
    bookingCollection,
    "insertOne",
    async () => ({
      acknowledged: true,
      insertedId: new ObjectId(),
    }),
  );

  assert.deepEqual(
    await bookingService.createBooking(
      {
        passengerId: "691f1c2a4f8e5b00123456c0",
        trainId,
        fromStation: "Dhaka",
        toStation: "Dinajpur",
        journeyDate,
        quantity: 2,
      },
      bookingReferenceDate,
    ),
    { status: "not-enough-seats" },
  );
  assert.equal(insertOne.mock.callCount(), 0);
  assert.equal(inventoryFind.mock.callCount(), 0);
});
