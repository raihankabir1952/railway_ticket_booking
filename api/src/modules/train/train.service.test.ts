import assert from "node:assert/strict";
import { test } from "node:test";
import { ObjectId } from "mongodb";
import { bookingCollection } from "../booking/booking.model.ts";
import stationService from "../station/station.service.ts";
import { trainCollection, type Train } from "./train.model.ts";
import trainServices from "./train.service.ts";

const validTrainRequest = {
  name: "Subarna Express",
  number: "701",
  origin: "Dhaka",
  destination: "Chattogram",
  departureTime: "07:00",
  arrivalTime: "13:00",
  coaches: [
    { label: "A", seatCapacity: 40 },
    { label: "B", seatCapacity: 60 },
  ],
  capacity: 100,
  fare: {
    amountMinor: 50000,
    currency: "BDT",
  },
};

const trainId = "691f1c2a4f8e5b0012345678";
const operatorId = "operator-user-id";

function makeTrain(overrides: Partial<Train> = {}): Train {
  return {
    _id: trainId,
    name: "Subarna Express",
    number: "701",
    origin: "Dhaka",
    destination: "Chattogram",
    departureTime: "07:00",
    arrivalTime: "13:00",
    timezone: "Asia/Dhaka",
    fare: {
      amountMinor: 50000,
      currency: "BDT",
    },
    status: "ACTIVE",
    operatorId,
    capacity: 100,
    confirmedCount: 4,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

test("loads an Operator-owned train by its id", async (t) => {
  const ownedTrain = makeTrain();
  const findOne = t.mock.method(
    trainCollection,
    "findOne",
    async () => ownedTrain,
  );
  const result = await trainServices.loadMyTrainDetails(
    trainId.toUpperCase(),
    operatorId,
  );

  assert.deepEqual(findOne.mock.calls[0]?.arguments[0], {
    _id: trainId,
    operatorId,
  });
  assert.deepEqual(result, { status: "success", train: ownedTrain });
});

test("returns not-found when the train does not belong to the Operator", async (t) => {
  const findOne = t.mock.method(trainCollection, "findOne", async () => null);

  assert.deepEqual(
    await trainServices.loadMyTrainDetails(trainId, operatorId),
    { status: "not-found" },
  );
  assert.deepEqual(findOne.mock.calls[0]?.arguments[0], {
    _id: trainId,
    operatorId,
  });
});

test("rejects an invalid train id without querying MongoDB", async (t) => {
  const findOne = t.mock.method(trainCollection, "findOne", async () => null);

  assert.deepEqual(
    await trainServices.loadMyTrainDetails("bad-id", operatorId),
    { status: "invalid-id" },
  );
  assert.equal(findOne.mock.callCount(), 0);
});

test("deletes an owned train only after confirming it has no booking history", async (t) => {
  const trainLookup = t.mock.method(
    trainCollection,
    "findOne",
    async () => makeTrain(),
  );
  const bookingLookup = t.mock.method(
    bookingCollection,
    "findOne",
    async () => null,
  );
  const deleteOne = t.mock.method(trainCollection, "deleteOne", async () => ({
    acknowledged: true,
    deletedCount: 1,
  }));

  assert.deepEqual(
    await trainServices.deleteTrain(trainId, operatorId),
    { status: "deleted" },
  );
  assert.deepEqual(trainLookup.mock.calls[0]?.arguments[0], {
    _id: trainId,
    operatorId,
  });
  assert.deepEqual(bookingLookup.mock.calls[0]?.arguments[0], {
    trainId: {
      $in: [trainId, new ObjectId(trainId)],
    },
  });
  assert.deepEqual(deleteOne.mock.calls[0]?.arguments[0], {
    _id: trainId,
    operatorId,
  });
});

test("blocks deletion when any booking record references the train", async (t) => {
  t.mock.method(trainCollection, "findOne", async () => makeTrain());
  t.mock.method(bookingCollection, "findOne", async () => ({
    _id: new ObjectId(),
    trainId: new ObjectId(trainId),
  }));
  const deleteOne = t.mock.method(trainCollection, "deleteOne", async () => ({
    acknowledged: true,
    deletedCount: 1,
  }));

  assert.deepEqual(
    await trainServices.deleteTrain(trainId, operatorId),
    { status: "dependency-conflict" },
  );
  assert.equal(deleteOne.mock.callCount(), 0);
});

test("does not check dependencies or delete a train owned by someone else", async (t) => {
  t.mock.method(trainCollection, "findOne", async () => null);
  const bookingLookup = t.mock.method(
    bookingCollection,
    "findOne",
    async () => null,
  );
  const deleteOne = t.mock.method(trainCollection, "deleteOne", async () => ({
    acknowledged: true,
    deletedCount: 1,
  }));

  assert.deepEqual(
    await trainServices.deleteTrain(trainId, operatorId),
    { status: "not-found" },
  );
  assert.equal(bookingLookup.mock.callCount(), 0);
  assert.equal(deleteOne.mock.callCount(), 0);
});

test("rejects an invalid delete id without querying MongoDB", async (t) => {
  const findOne = t.mock.method(trainCollection, "findOne", async () => null);

  assert.deepEqual(
    await trainServices.deleteTrain("not-an-object-id", operatorId),
    { status: "invalid-id" },
  );
  assert.equal(findOne.mock.callCount(), 0);
});

test("updates an owned train and preserves session ownership and server fields", async (t) => {
  const existingTrain = makeTrain();
  const updatedTrain = makeTrain({
    name: "Updated Express",
    capacity: 20,
  });
  let trainLookupCount = 0;
  const findOne = t.mock.method(trainCollection, "findOne", async () => {
    trainLookupCount += 1;
    return trainLookupCount === 1 ? existingTrain : updatedTrain;
  });
  const updateOne = t.mock.method(trainCollection, "updateOne", async () => ({
    acknowledged: true,
    matchedCount: 1,
    modifiedCount: 1,
    upsertedCount: 0,
    upsertedId: null,
  }));

  const result = await trainServices.updateTrain(trainId, operatorId, {
    name: "Updated Express",
    capacity: 20,
  });

  assert.equal(result.status, "success");
  assert.deepEqual(findOne.mock.calls[0]?.arguments[0], {
    _id: trainId,
    operatorId,
  });
  assert.deepEqual(updateOne.mock.calls[0]?.arguments[0], {
    _id: trainId,
    operatorId,
    confirmedCount: { $lte: 20 },
  });
  const updateDocument = updateOne.mock.calls[0]?.arguments[1];
  assert.ok(updateDocument);
  if (Array.isArray(updateDocument)) {
    assert.fail("Expected an update operator document.");
  }
  assert.notEqual(updateDocument.$set?.updatedAt, existingTrain.updatedAt);
  if (result.status === "success") {
    assert.equal(result.train.operatorId, operatorId);
    assert.equal(result.train.name, "Updated Express");
    assert.equal(result.train.capacity, 20);
  }
});

test("rejects malformed ids, empty updates, and protected fields", async (t) => {
  const findOne = t.mock.method(trainCollection, "findOne", async () => null);

  assert.deepEqual(
    await trainServices.updateTrain("not-an-object-id", operatorId, {
      name: "New name",
    }),
    { status: "invalid-id" },
  );
  assert.deepEqual(
    await trainServices.updateTrain(trainId, operatorId, {}),
    {
      status: "invalid-input",
      message: "At least one editable field is required.",
    },
  );
  assert.deepEqual(
    await trainServices.updateTrain(trainId, operatorId, {
      operatorId: "another-operator",
    }),
    {
      status: "invalid-input",
      message: "Field 'operatorId' cannot be changed.",
    },
  );
  assert.equal(findOne.mock.callCount(), 0);
});

test("returns not-found for a train not owned by the Operator", async (t) => {
  t.mock.method(trainCollection, "findOne", async () => null);

  assert.deepEqual(
    await trainServices.updateTrain(trainId, operatorId, {
      name: "Updated Express",
    }),
    { status: "not-found" },
  );
});

test("rejects duplicate train numbers", async (t) => {
  const existingTrain = makeTrain();
  const duplicateTrain = makeTrain({
    _id: "691f1c2a4f8e5b0012345679",
    number: "702",
  });
  let trainLookupCount = 0;
  t.mock.method(trainCollection, "findOne", async () => {
    trainLookupCount += 1;
    return trainLookupCount === 1 ? existingTrain : duplicateTrain;
  });
  const updateOne = t.mock.method(trainCollection, "updateOne", async () => ({
    acknowledged: true,
    matchedCount: 1,
    modifiedCount: 1,
    upsertedCount: 0,
    upsertedId: null,
  }));

  assert.deepEqual(
    await trainServices.updateTrain(trainId, operatorId, { number: "702" }),
    { status: "duplicate-number" },
  );
  assert.equal(updateOne.mock.callCount(), 0);
});

test("rejects capacity below confirmed tickets", async (t) => {
  t.mock.method(trainCollection, "findOne", async () => makeTrain());
  const updateOne = t.mock.method(trainCollection, "updateOne", async () => ({
    acknowledged: true,
    matchedCount: 1,
    modifiedCount: 1,
    upsertedCount: 0,
    upsertedId: null,
  }));

  assert.deepEqual(
    await trainServices.updateTrain(trainId, operatorId, { capacity: 3 }),
    { status: "capacity-conflict" },
  );
  assert.equal(updateOne.mock.callCount(), 0);
});

test("rechecks capacity atomically when confirmedCount changes before update", async (t) => {
  let trainLookupCount = 0;
  t.mock.method(trainCollection, "findOne", async () => {
    trainLookupCount += 1;
    return makeTrain({
      confirmedCount: trainLookupCount === 1 ? 4 : 12,
    });
  });
  const updateOne = t.mock.method(trainCollection, "updateOne", async () => ({
    acknowledged: true,
    matchedCount: 0,
    modifiedCount: 0,
    upsertedCount: 0,
    upsertedId: null,
  }));

  assert.deepEqual(
    await trainServices.updateTrain(trainId, operatorId, { capacity: 10 }),
    { status: "capacity-conflict" },
  );
  assert.deepEqual(updateOne.mock.calls[0]?.arguments[0], {
    _id: trainId,
    operatorId,
    confirmedCount: { $lte: 10 },
  });
});

test("rejects route and fare changes when bookings exist", async (t) => {
  t.mock.method(trainCollection, "findOne", async () => makeTrain());
  t.mock.method(bookingCollection, "findOne", async () => ({
    _id: new ObjectId(),
    trainId: new ObjectId(trainId),
  }));
  const updateOne = t.mock.method(trainCollection, "updateOne", async () => ({
    acknowledged: true,
    matchedCount: 1,
    modifiedCount: 1,
    upsertedCount: 0,
    upsertedId: null,
  }));

  assert.deepEqual(
    await trainServices.updateTrain(trainId, operatorId, { origin: "Sylhet" }),
    { status: "booking-conflict" },
  );
  assert.deepEqual(
    await trainServices.updateTrain(trainId, operatorId, {
      fare: { amountMinor: 60000, currency: "BDT" },
    }),
    { status: "booking-conflict" },
  );
  assert.equal(updateOne.mock.callCount(), 0);
});

test("updates coach configuration and derives total capacity", async (t) => {
  const existingTrain = makeTrain();
  const coaches = [
    { label: "A", seatCapacity: 40 },
    { label: "B", seatCapacity: 40 },
    { label: "C", seatCapacity: 50 },
    { label: "D", seatCapacity: 50 },
  ];
  const updatedTrain = makeTrain({ coaches, capacity: 180 });
  let trainLookupCount = 0;
  t.mock.method(trainCollection, "findOne", async () => {
    trainLookupCount += 1;
    return trainLookupCount === 1 ? existingTrain : updatedTrain;
  });
  const updateOne = t.mock.method(trainCollection, "updateOne", async () => ({
    acknowledged: true,
    matchedCount: 1,
    modifiedCount: 1,
    upsertedCount: 0,
    upsertedId: null,
  }));

  const result = await trainServices.updateTrain(trainId, operatorId, {
    coaches,
  });

  assert.equal(result.status, "success");
  assert.deepEqual(updateOne.mock.calls[0]?.arguments[0], {
    _id: trainId,
    operatorId,
    confirmedCount: { $lte: 180 },
  });
  const updateDocument = updateOne.mock.calls[0]?.arguments[1];
  assert.ok(updateDocument && !Array.isArray(updateDocument));
  assert.deepEqual(updateDocument.$set?.coaches, coaches);
  assert.equal(updateDocument.$set?.capacity, 180);
  if (result.status === "success") {
    assert.equal(result.train.capacity, 180);
    assert.deepEqual(result.train.coaches, coaches);
  }
});

test("rejects invalid coach updates and capacity mismatches without writing", async (t) => {
  const findOne = t.mock.method(trainCollection, "findOne", async () => null);
  const updateOne = t.mock.method(trainCollection, "updateOne", async () => ({
    acknowledged: true,
    matchedCount: 1,
    modifiedCount: 1,
    upsertedCount: 0,
    upsertedId: null,
  }));

  assert.deepEqual(
    await trainServices.updateTrain(trainId, operatorId, {
      coaches: [
        { label: "A", seatCapacity: 40 },
        { label: "A", seatCapacity: 50 },
      ],
    }),
    {
      status: "invalid-input",
      message: "Coach labels must be unique within a train.",
    },
  );
  assert.deepEqual(
    await trainServices.updateTrain(trainId, operatorId, {
      coaches: [
        { label: "A", seatCapacity: 0 },
        { label: "B", seatCapacity: -2 },
      ],
    }),
    {
      status: "invalid-input",
      message: "Each coach seatCapacity must be a positive integer.",
    },
  );
  assert.deepEqual(
    await trainServices.updateTrain(trainId, operatorId, {
      coaches: [{ label: "A", seatCapacity: 1.5 }],
    }),
    {
      status: "invalid-input",
      message: "Each coach seatCapacity must be a positive integer.",
    },
  );
  assert.deepEqual(
    await trainServices.updateTrain(trainId, operatorId, { coaches: [] }),
    {
      status: "invalid-input",
      message: "At least one coach is required.",
    },
  );
  assert.deepEqual(
    await trainServices.updateTrain(trainId, operatorId, {
      coaches: [{ label: "A", seatCapacity: 40 }],
      capacity: 100,
    }),
    {
      status: "invalid-input",
      message: "capacity must match the total seat capacity of the coaches.",
    },
  );
  assert.equal(findOne.mock.callCount(), 0);
  assert.equal(updateOne.mock.callCount(), 0);
});

test("rejects derived coach capacity below confirmed tickets", async (t) => {
  t.mock.method(trainCollection, "findOne", async () => makeTrain());
  const updateOne = t.mock.method(trainCollection, "updateOne", async () => ({
    acknowledged: true,
    matchedCount: 1,
    modifiedCount: 1,
    upsertedCount: 0,
    upsertedId: null,
  }));

  assert.deepEqual(
    await trainServices.updateTrain(trainId, operatorId, {
      coaches: [{ label: "A", seatCapacity: 3 }],
    }),
    { status: "capacity-conflict" },
  );
  assert.equal(updateOne.mock.callCount(), 0);
});

test("rejects direct capacity changes when coaches are configured", async (t) => {
  t.mock.method(trainCollection, "findOne", async () =>
    makeTrain({ coaches: [{ label: "A", seatCapacity: 100 }] }),
  );
  const updateOne = t.mock.method(trainCollection, "updateOne", async () => ({
    acknowledged: true,
    matchedCount: 1,
    modifiedCount: 1,
    upsertedCount: 0,
    upsertedId: null,
  }));

  assert.deepEqual(
    await trainServices.updateTrain(trainId, operatorId, { capacity: 120 }),
    {
      status: "invalid-input",
      message:
        "capacity cannot be changed directly when coaches are configured. Update the coaches instead.",
    },
  );
  assert.equal(updateOne.mock.callCount(), 0);
});

test("rejects malformed editable fields", async (t) => {
  const findOne = t.mock.method(trainCollection, "findOne", async () => null);

  assert.deepEqual(
    await trainServices.updateTrain(trainId, operatorId, { capacity: 2.5 }),
    {
      status: "invalid-input",
      message: "capacity must be a positive integer.",
    },
  );
  assert.deepEqual(
    await trainServices.updateTrain(trainId, operatorId, {
      fare: { amountMinor: 0, currency: "BDT" },
    }),
    {
      status: "invalid-input",
      message: "fare.amountMinor must be a positive integer.",
    },
  );
  assert.equal(findOne.mock.callCount(), 0);
});

test("loads only an Operator's trains in newest-first order", async (t) => {
  const operatorId = "operator-user-id";
  const trains = [
    {
      ...validTrainRequest,
      _id: "newest-train",
      timezone: "Asia/Dhaka" as const,
      operatorId,
      confirmedCount: 0,
      createdAt: "2026-12-02T10:00:00.000Z",
      updatedAt: "2026-12-02T10:00:00.000Z",
    },
    {
      ...validTrainRequest,
      _id: "other-operator-train",
      timezone: "Asia/Dhaka" as const,
      operatorId: "another-operator",
      confirmedCount: 0,
      createdAt: "2026-12-02T09:00:00.000Z",
      updatedAt: "2026-12-02T09:00:00.000Z",
    },
  ];
  const cursor = trainCollection.find({});
  const find = t.mock.method(trainCollection, "find", () => cursor);
  const sort = t.mock.method(cursor, "sort", () => cursor);
  const skip = t.mock.method(cursor, "skip", () => cursor);
  const limit = t.mock.method(cursor, "limit", () => cursor);
  t.mock.method(cursor, "toArray", async () => trains);
  const countDocuments = t.mock.method(
    trainCollection,
    "countDocuments",
    async () => 1,
  );

  const result = await trainServices.loadMyTrains(operatorId, {
    page: 2,
    limit: 10,
  });

  assert.deepEqual(find.mock.calls[0]?.arguments[0], { operatorId });
  assert.deepEqual(sort.mock.calls[0]?.arguments[0], {
    createdAt: -1,
    _id: -1,
  });
  assert.equal(skip.mock.calls[0]?.arguments[0], 10);
  assert.equal(limit.mock.calls[0]?.arguments[0], 10);
  assert.deepEqual(countDocuments.mock.calls[0]?.arguments[0], {
    operatorId,
  });
  assert.deepEqual(
    result.trains.map((train) => train._id),
    ["newest-train"],
  );
  assert.equal(result.trains[0]?.operatorId, operatorId);
  assert.equal(result.total, 1);
});

test("returns an empty list when an Operator has no trains", async (t) => {
  const cursor = trainCollection.find({});
  t.mock.method(trainCollection, "find", () => cursor);
  t.mock.method(cursor, "sort", () => cursor);
  t.mock.method(cursor, "skip", () => cursor);
  t.mock.method(cursor, "limit", () => cursor);
  t.mock.method(cursor, "toArray", async () => []);
  t.mock.method(trainCollection, "countDocuments", async () => 0);

  assert.deepEqual(
    await trainServices.loadMyTrains("operator-without-trains", {
      page: 1,
      limit: 10,
    }),
    { trains: [], total: 0 },
  );
});

test("filters an Operator's schedules and summarises the operating day", async (t) => {
  const ownerId = "operator-user-id";

  const trains = [
    {
      ...validTrainRequest,
      _id: "owned-train",
      timezone: "Asia/Dhaka" as const,
      operatorId: ownerId,
      confirmedCount: 0,
      createdAt: "2026-12-02T10:00:00.000Z",
      updatedAt: "2026-12-02T10:00:00.000Z",
    },
    {
      ...validTrainRequest,
      _id: "other-operator-train",
      timezone: "Asia/Dhaka" as const,
      operatorId: "another-operator",
      confirmedCount: 0,
      createdAt: "2026-12-02T09:00:00.000Z",
      updatedAt: "2026-12-02T09:00:00.000Z",
    },
  ];

  const cursor = trainCollection.find({});
  const find = t.mock.method(trainCollection, "find", () => cursor);
  t.mock.method(cursor, "sort", () => cursor);
  t.mock.method(cursor, "skip", () => cursor);
  t.mock.method(cursor, "limit", () => cursor);
  t.mock.method(cursor, "toArray", async () => trains);

  // Page total, then the summary counts: total, active, off today.
  const counts = [1, 5, 4, 2];
  t.mock.method(trainCollection, "countDocuments", async () => counts.shift() ?? 0);

  const result = await trainServices.loadMyTrains(ownerId, {
    page: 1,
    limit: 10,
    search: "A.B",
    filter: "OPERATING",
    day: "FRIDAY",
  });

  const query = find.mock.calls[0]?.arguments[0] as {
    operatorId?: string;
    status?: string;
    offDays?: unknown;
    $or?: { name?: RegExp }[];
  };

  assert.equal(query.operatorId, ownerId);
  assert.equal(query.status, "ACTIVE");
  assert.deepEqual(query.offDays, { $ne: "FRIDAY" });
  assert.equal(query.$or?.length, 4);
  assert.equal(query.$or?.[0]?.name?.source, "A\\.B");
  assert.equal(query.$or?.[0]?.name?.flags, "i");

  assert.deepEqual(
    result.trains.map((train) => train._id),
    ["owned-train"],
  );
  assert.equal(result.total, 1);
  assert.deepEqual(result.summary, {
    total: 5,
    active: 4,
    inactive: 1,
    operatingToday: 2,
    offToday: 2,
  });
});

test("lists only active trains and applies optional route filters", async (t) => {
  const cursor = trainCollection.find({});
  const find = t.mock.method(trainCollection, "find", () => cursor);
  t.mock.method(cursor, "sort", () => cursor);
  const skip = t.mock.method(cursor, "skip", () => cursor);
  t.mock.method(cursor, "limit", () => cursor);
  t.mock.method(cursor, "toArray", async () => [makeTrain()]);
  const countDocuments = t.mock.method(
    trainCollection,
    "countDocuments",
    async () => 1,
  );

  const result = await trainServices.loadAllTrains({
    page: 2,
    limit: 5,
    origin: "Dhaka",
    destination: "Chattogram",
  });

  const filteredQuery = find.mock.calls[0]?.arguments[0] as {
    status?: string;
    origin?: RegExp;
    destination?: RegExp;
  };

  assert.equal(filteredQuery.status, "ACTIVE");
  assert.equal(filteredQuery.origin?.source, "^Dhaka$");
  assert.equal(filteredQuery.origin?.flags, "i");
  assert.equal(filteredQuery.destination?.source, "^Chattogram$");
  assert.equal(filteredQuery.destination?.flags, "i");
  assert.deepEqual(countDocuments.mock.calls[0]?.arguments[0], filteredQuery);
  assert.equal(skip.mock.calls[0]?.arguments[0], 5);
  assert.equal(result.total, 1);
  assert.equal(result.trains[0]?._id, trainId);

  await trainServices.loadAllTrains({ page: 1, limit: 10 });

  const unfilteredQuery = find.mock.calls[1]?.arguments[0] as {
    status?: string;
    origin?: unknown;
    destination?: unknown;
  };

  assert.deepEqual(unfilteredQuery, { status: "ACTIVE" });
});

test("creates an Operator train with requested capacity and session ownership", async (t) => {
  const insertOne = t.mock.method(
    trainCollection,
    "insertOne",
    async () => ({
      acknowledged: true,
      insertedId: "mock-train-id",
    }),
  );
  const operatorId = "6b0fa0b5fb3ea0ca9b42e852";

  const result = await trainServices.createTrain(validTrainRequest, {
    id: operatorId,
    role: "OPERATOR",
  });

  assert.equal(result.status, "success");
  assert.equal(insertOne.mock.callCount(), 1);
  if (result.status !== "success") return;

  const insertedTrain = insertOne.mock.calls[0]?.arguments[0];
  assert.ok(insertedTrain);
  assert.equal(insertedTrain.operatorId, operatorId);
  assert.equal(insertedTrain.capacity, 100);
  assert.deepEqual(insertedTrain.coaches, [
    { label: "A", seatCapacity: 40 },
    { label: "B", seatCapacity: 60 },
  ]);
  assert.equal(insertedTrain.confirmedCount, 0);
  assert.equal(insertedTrain.timezone, "Asia/Dhaka");
  assert.equal(insertedTrain.createdAt, insertedTrain.updatedAt);
  assert.match(result.train._id, /^[a-f\d]{24}$/i);
});

test("creates trains with different positive capacities derived from coaches", async (t) => {
  const insertOne = t.mock.method(
    trainCollection,
    "insertOne",
    async () => ({
      acknowledged: true,
      insertedId: "mock-train-id",
    }),
  );
  const coaches = [
    { label: "A", seatCapacity: 90 },
    { label: "B", seatCapacity: 90 },
    { label: "C", seatCapacity: 90 },
    { label: "D", seatCapacity: 90 },
  ];

  const request = { ...validTrainRequest, coaches };
  delete (request as { capacity?: unknown }).capacity;

  const result = await trainServices.createTrain(
    request,
    { id: "operator-user-id", role: "OPERATOR" },
  );

  assert.equal(result.status, "success");
  const insertedTrain = insertOne.mock.calls[0]?.arguments[0];
  assert.ok(insertedTrain);
  assert.equal(insertedTrain.capacity, 360);
  assert.deepEqual(insertedTrain.coaches, coaches);
});

test("rejects invalid or duplicate coach configurations on create", async (t) => {
  const insertOne = t.mock.method(
    trainCollection,
    "insertOne",
    async () => ({
      acknowledged: true,
      insertedId: "mock-train-id",
    }),
  );
  const creator = {
    id: "operator-user-id",
    role: "OPERATOR" as const,
  };

  const missingCoaches = { ...validTrainRequest };
  delete (missingCoaches as { coaches?: unknown }).coaches;
  assert.deepEqual(await trainServices.createTrain(missingCoaches, creator), {
    status: "invalid-input",
    message: "coaches must be an array.",
  });

  assert.deepEqual(
    await trainServices.createTrain(
      { ...validTrainRequest, coaches: [] },
      creator,
    ),
    {
      status: "invalid-input",
      message: "At least one coach is required.",
    },
  );

  assert.deepEqual(
    await trainServices.createTrain(
      {
        ...validTrainRequest,
        coaches: [
          { label: "A", seatCapacity: 40 },
          { label: "a", seatCapacity: 50 },
        ],
      },
      creator,
    ),
    {
      status: "invalid-input",
      message: "Coach labels must be unique within a train.",
    },
  );

  for (const seatCapacity of [0, -5, 12.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.deepEqual(
      await trainServices.createTrain(
        {
          ...validTrainRequest,
          coaches: [{ label: "A", seatCapacity }],
        },
        creator,
      ),
      {
        status: "invalid-input",
        message: "Each coach seatCapacity must be a positive integer.",
      },
    );
  }

  assert.deepEqual(
    await trainServices.createTrain(
      {
        ...validTrainRequest,
        coaches: [{ label: "  ", seatCapacity: 40 }],
      },
      creator,
    ),
    {
      status: "invalid-input",
      message: "Each coach label is required and must be a non-empty string.",
    },
  );

  assert.deepEqual(
    await trainServices.createTrain(
      { ...validTrainRequest, capacity: 999 },
      creator,
    ),
    {
      status: "invalid-input",
      message: "capacity must match the total seat capacity of the coaches.",
    },
  );

  assert.equal(insertOne.mock.callCount(), 0);
});

test("derives total capacity from trimmed coaches and ignores client capacity when omitted", async (t) => {
  const insertOne = t.mock.method(
    trainCollection,
    "insertOne",
    async () => ({
      acknowledged: true,
      insertedId: "mock-train-id",
    }),
  );

  const request = {
    ...validTrainRequest,
    coaches: [
      { label: " A ", seatCapacity: 40 },
      { label: "B", seatCapacity: 50 },
      { label: "C", seatCapacity: 50 },
      { label: "D", seatCapacity: 50 },
    ],
  };
  delete (request as { capacity?: unknown }).capacity;

  const result = await trainServices.createTrain(request, {
    id: "operator-user-id",
    role: "OPERATOR",
  });

  assert.equal(result.status, "success");
  const insertedTrain = insertOne.mock.calls[0]?.arguments[0];
  assert.ok(insertedTrain);
  assert.equal(insertedTrain.capacity, 190);
  assert.deepEqual(insertedTrain.coaches, [
    { label: "A", seatCapacity: 40 },
    { label: "B", seatCapacity: 50 },
    { label: "C", seatCapacity: 50 },
    { label: "D", seatCapacity: 50 },
  ]);
});

test("creates Admin trains without assigning an operatorId", async (t) => {
  t.mock.method(trainCollection, "insertOne", async () => ({
    acknowledged: true,
    insertedId: "mock-train-id",
  }));

  const result = await trainServices.createTrain(validTrainRequest, {
    id: "admin-user-id",
    role: "ADMIN",
  });

  assert.equal(result.status, "success");
  if (result.status === "success") {
    assert.equal(result.train.operatorId, undefined);
  }
});

test("rejects invalid capacity and client-supplied server-owned fields without writing", async (t) => {
  const insertOne = t.mock.method(
    trainCollection,
    "insertOne",
    async () => ({
      acknowledged: true,
      insertedId: "mock-train-id",
    }),
  );
  const creator = {
    id: "operator-user-id",
    role: "OPERATOR" as const,
  };

  assert.deepEqual(
    await trainServices.createTrain(
      { ...validTrainRequest, confirmedCount: 0 },
      creator,
    ),
    {
      status: "invalid-input",
      message: "confirmedCount is a server-owned field.",
    },
  );
  assert.deepEqual(
    await trainServices.createTrain(
      { ...validTrainRequest, operatorId: "forged-operator-id" },
      creator,
    ),
    {
      status: "invalid-input",
      message: "Field 'operatorId' is not allowed.",
    },
  );
  for (const capacity of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.deepEqual(
      await trainServices.createTrain(
        { ...validTrainRequest, capacity },
        creator,
      ),
      {
        status: "invalid-input",
        message: "capacity must be a positive integer.",
      },
    );
  }
  assert.equal(insertOne.mock.callCount(), 0);
});

test("rejects invalid required fields and fare details without writing", async (t) => {
  const insertOne = t.mock.method(
    trainCollection,
    "insertOne",
    async () => ({
      acknowledged: true,
      insertedId: "mock-train-id",
    }),
  );
  const creator = {
    id: "operator-user-id",
    role: "OPERATOR" as const,
  };

  const missingName = await trainServices.createTrain(
    { ...validTrainRequest, name: "  " },
    creator,
  );
  const zeroFare = await trainServices.createTrain(
    { ...validTrainRequest, fare: { amountMinor: 0, currency: "BDT" } },
    creator,
  );
  const unsupportedCurrency = await trainServices.createTrain(
    { ...validTrainRequest, fare: { amountMinor: 100, currency: "USD" } },
    creator,
  );

  assert.deepEqual(missingName, {
    status: "invalid-input",
    message: "name is required and must be a non-empty string.",
  });
  assert.deepEqual(zeroFare, {
    status: "invalid-input",
    message: "fare.amountMinor must be a positive integer.",
  });
  assert.deepEqual(unsupportedCurrency, {
    status: "invalid-input",
    message: "fare.currency must be BDT.",
  });
  assert.equal(insertOne.mock.callCount(), 0);
});

test("searches ordered active-route stations and sums segment fares", async (t) => {
  const dhaka = {
    _id: new ObjectId("691f1c2a4f8e5b0012345601"),
    name: "Dhaka",
    code: "DHK",
    division: "Dhaka",
    isActive: true,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
  };
  const natore = {
    ...dhaka,
    _id: new ObjectId("691f1c2a4f8e5b0012345602"),
    name: "Natore",
    code: "NAT",
  };
  const dinajpur = {
    ...dhaka,
    _id: new ObjectId("691f1c2a4f8e5b0012345603"),
    name: "Dinajpur",
    code: "DIN",
  };
  const parbatipur = {
    ...dhaka,
    _id: new ObjectId("691f1c2a4f8e5b0012345604"),
    name: "Parbatipur",
    code: "PAR",
  };
  const train = makeTrain({
    origin: "Dhaka",
    destination: "Parbatipur",
    route: [
      {
        stationId: dhaka._id,
        departureTime: "22:00",
        fareFromPreviousMinor: 0,
      },
      {
        stationId: natore._id,
        arrivalTime: "23:00",
        departureTime: "23:10",
        fareFromPreviousMinor: 20000,
      },
      {
        stationId: dinajpur._id,
        arrivalTime: "01:00",
        departureTime: "01:10",
        fareFromPreviousMinor: 25000,
      },
      {
        stationId: parbatipur._id,
        arrivalTime: "02:00",
        fareFromPreviousMinor: 30000,
      },
    ],
  });
  const cursor = trainCollection.find({});
  t.mock.method(stationService, "loadAllStations", async () => [
    dhaka,
    natore,
    dinajpur,
    parbatipur,
  ]);
  const find = t.mock.method(trainCollection, "find", () => cursor);
  t.mock.method(cursor, "toArray", async () => [train]);

  const result = await trainServices.loadSearchTrains(
    "Natore",
    "Dinajpur",
    "2026-12-10",
  );

  assert.equal(result.status, "success");
  if (result.status !== "success") return;
  assert.equal(result.trains.length, 1);
  assert.equal(result.total, 1);
  assert.deepEqual(result.trains[0], {
    id: train._id,
    name: train.name,
    number: train.number,
    origin: train.origin,
    destination: train.destination,
    route: [
      {
        name: "Dhaka",
        arrivalTime: null,
        departureTime: "22:00",
        fareFromPreviousMinor: 0,
      },
      {
        name: "Natore",
        arrivalTime: "23:00",
        departureTime: "23:10",
        fareFromPreviousMinor: 20000,
      },
      {
        name: "Dinajpur",
        arrivalTime: "01:00",
        departureTime: "01:10",
        fareFromPreviousMinor: 25000,
      },
      {
        name: "Parbatipur",
        arrivalTime: "02:00",
        departureTime: null,
        fareFromPreviousMinor: 30000,
      },
    ],
    boardingStation: "Natore",
    destinationStation: "Dinajpur",
    departureTime: "23:10",
    arrivalTime: "01:00",
    journeyDurationMinutes: 110,
    fare: { amountMinor: 25000, currency: "BDT" },
  });
  assert.deepEqual(find.mock.calls[0]?.arguments[0], {
    status: "ACTIVE",
  });

  const dhakaToNatore = await trainServices.loadSearchTrains(
    "Dhaka",
    "Natore",
    "2026-12-10",
  );
  assert.equal(dhakaToNatore.status, "success");
  if (dhakaToNatore.status === "success") {
    assert.equal(dhakaToNatore.trains[0]?.fare.amountMinor, 20000);
  }

  const dhakaToParbatipur = await trainServices.loadSearchTrains(
    "DHK",
    "PAR",
    "2026-12-10",
  );
  assert.equal(dhakaToParbatipur.status, "success");
  if (dhakaToParbatipur.status === "success") {
    assert.equal(dhakaToParbatipur.trains[0]?.fare.amountMinor, 75000);
  }
});

test("rejects a reverse journey even when both stations are on the train", async (t) => {
  const from = {
    _id: new ObjectId("691f1c2a4f8e5b0012345611"),
    name: "Natore",
    code: "NAT",
    division: "Rajshahi",
    isActive: true,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
  };
  const to = {
    ...from,
    _id: new ObjectId("691f1c2a4f8e5b0012345612"),
    name: "Dinajpur",
    code: "DIN",
  };
  const cursor = trainCollection.find({});
  t.mock.method(stationService, "loadAllStations", async () => [from, to]);
  t.mock.method(trainCollection, "find", () => cursor);
  t.mock.method(cursor, "toArray", async () => [
    makeTrain({
      route: [
        {
          stationId: from._id,
          departureTime: "08:00",
          fareFromPreviousMinor: 0,
        },
        {
          stationId: to._id,
          arrivalTime: "10:00",
          fareFromPreviousMinor: 10000,
        },
      ],
    }),
  ]);

  assert.deepEqual(
    await trainServices.loadSearchTrains("Dinajpur", "Natore", "2026-12-10"),
    { status: "success", trains: [], total: 0 },
  );
});

test("uses stored endpoint fields without synthesizing route stops", async (t) => {
  const dhaka = {
    _id: new ObjectId("691f1c2a4f8e5b0012345621"),
    name: "Dhaka",
    code: "DHK",
    division: "Dhaka",
    isActive: true,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
  };
  const natore = {
    ...dhaka,
    _id: new ObjectId("691f1c2a4f8e5b0012345622"),
    name: "Natore",
    code: "NAT",
  };
  const cursor = trainCollection.find({});
  t.mock.method(stationService, "loadAllStations", async () => [dhaka, natore]);
  t.mock.method(trainCollection, "find", () => cursor);
  t.mock.method(cursor, "toArray", async () => [
    makeTrain({
      origin: "Dhaka",
      destination: "Natore",
      departureTime: "10:00",
      arrivalTime: "12:00",
      fare: { amountMinor: 35000, currency: "BDT" },
    }),
  ]);

  const result = await trainServices.loadSearchTrains("DHK", "NAT", "2026-12-10");

  assert.equal(result.status, "success");
  if (result.status !== "success") return;
  assert.equal(result.total, 1);
  assert.equal(result.trains[0]?.origin, "Dhaka");
  assert.equal(result.trains[0]?.destination, "Natore");
  assert.equal(result.trains[0]?.route, undefined);
  assert.equal(result.trains[0]?.fare.amountMinor, 35000);
  assert.equal(result.trains[0]?.journeyDurationMinutes, 120);
});

test("paginates search results in a stable order without repeating trains", async (t) => {
  const dhaka = {
    _id: new ObjectId("691f1c2a4f8e5b0012345651"),
    name: "Dhaka",
    code: "DHK",
    division: "Dhaka",
    isActive: true,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
  };
  const dinajpur = {
    ...dhaka,
    _id: new ObjectId("691f1c2a4f8e5b0012345652"),
    name: "Dinajpur",
    code: "DIN",
  };
  t.mock.method(stationService, "loadAllStations", async () => [
    dhaka,
    dinajpur,
  ]);

  const ids = Array.from({ length: 12 }, (_, index) =>
    (0x1000 + index).toString(16).padStart(24, "0"),
  );
  const cursor = trainCollection.find({});
  const find = t.mock.method(trainCollection, "find", () => cursor);
  t.mock.method(cursor, "toArray", async () =>
    ids.map((id) =>
      makeTrain({
        _id: id,
        origin: "Dhaka",
        destination: "Dinajpur",
        number: `7${id.slice(-2)}`,
      }),
    ),
  );

  const page1 = await trainServices.loadSearchTrains(
    "Dhaka",
    "Dinajpur",
    "2026-12-10",
    1,
    10,
  );
  const page2 = await trainServices.loadSearchTrains(
    "Dhaka",
    "Dinajpur",
    "2026-12-10",
    2,
    10,
  );

  assert.equal(page1.status, "success");
  assert.equal(page2.status, "success");
  if (page1.status !== "success" || page2.status !== "success") return;

  assert.equal(page1.total, 12);
  assert.equal(page2.total, 12);
  assert.equal(page1.trains.length, 10);
  assert.equal(page2.trains.length, 2);

  const returnedIds = [...page1.trains, ...page2.trains].map(
    (train) => train.id,
  );
  assert.deepEqual(returnedIds, ids);
  assert.equal(find.mock.callCount(), 2);
});

test("derives unique search stations from active train routes and endpoints", async (t) => {
  const dhaka = {
    _id: new ObjectId("691f1c2a4f8e5b0012345641"),
    name: "Dhaka",
    code: "DHK",
    division: "Dhaka",
    isActive: true,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
  };
  const natore = {
    ...dhaka,
    _id: new ObjectId("691f1c2a4f8e5b0012345642"),
    name: "Natore",
    code: "NAT",
  };
  const closed = {
    ...dhaka,
    _id: new ObjectId("691f1c2a4f8e5b0012345643"),
    name: "Closed Station",
    code: "CLS",
    isActive: false,
  };
  const cursor = trainCollection.find({});
  const find = t.mock.method(trainCollection, "find", () => cursor);
  t.mock.method(stationService, "loadAllStations", async () => [
    dhaka,
    natore,
    closed,
  ]);
  t.mock.method(cursor, "toArray", async () => [
    makeTrain({
      route: [
        { stationId: dhaka._id, fareFromPreviousMinor: 0 },
        { stationId: natore._id, fareFromPreviousMinor: 10000 },
        { stationId: closed._id, fareFromPreviousMinor: 10000 },
      ],
    }),
    makeTrain({
      _id: "691f1c2a4f8e5b0012345644",
      origin: "Dhaka",
      destination: "Santahar",
    }),
  ]);

  assert.deepEqual(await trainServices.loadSearchStations(), [
    { name: "Dhaka", code: "DHK" },
    { name: "Natore", code: "NAT" },
    { name: "Santahar" },
  ]);
  assert.deepEqual(find.mock.calls[0]?.arguments[0], { status: "ACTIVE" });
});

test("rejects same or inactive/unknown stations", async (t) => {
  const dhaka = {
    _id: new ObjectId("691f1c2a4f8e5b0012345631"),
    name: "Dhaka",
    code: "DHK",
    division: "Dhaka",
    isActive: true,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
  };
  const inactive = {
    ...dhaka,
    _id: new ObjectId("691f1c2a4f8e5b0012345632"),
    name: "Closed Station",
    code: "CLS",
    isActive: false,
  };
  t.mock.method(stationService, "loadAllStations", async () => [
    dhaka,
    inactive,
  ]);
  const cursor = trainCollection.find({});
  const find = t.mock.method(trainCollection, "find", () => cursor);
  t.mock.method(cursor, "toArray", async () => [
    makeTrain({ origin: "Dhaka", destination: "Nowhere" }),
  ]);

  assert.deepEqual(
    await trainServices.loadSearchTrains(" ", "Dhaka", "2026-12-10"),
    {
      status: "invalid-input",
      message: "Both from and to stations are required.",
    },
  );
  assert.deepEqual(
    await trainServices.loadSearchTrains("Dhaka", "Dhaka", "2026-12-10"),
    {
      status: "invalid-input",
      message: "From and to stations must be different.",
    },
  );
  assert.deepEqual(
    await trainServices.loadSearchTrains("Dhaka", "Closed Station", "2026-12-10"),
    { status: "station-not-found", field: "to" },
  );
  assert.deepEqual(
    await trainServices.loadSearchTrains("Dhaka", "Unknown", "2026-12-10"),
    { status: "station-not-found", field: "to" },
  );
  assert.equal(find.mock.callCount(), 2);
});
