import assert from "node:assert/strict";
import { test } from "node:test";
import { trainCollection } from "./train.model.ts";
import trainServices from "./train.service.ts";

const validTrainRequest = {
  name: "Subarna Express",
  number: "701",
  origin: "Dhaka",
  destination: "Chattogram",
  departureTime: "07:00",
  arrivalTime: "13:00",
  capacity: 100,
  fare: {
    amountMinor: 50000,
    currency: "BDT",
  },
};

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
  assert.equal(insertedTrain.confirmedCount, 0);
  assert.equal(insertedTrain.timezone, "Asia/Dhaka");
  assert.equal(insertedTrain.createdAt, insertedTrain.updatedAt);
  assert.match(result.train._id, /^[a-f\d]{24}$/i);
});

test("creates trains with different positive capacities", async (t) => {
  const insertOne = t.mock.method(
    trainCollection,
    "insertOne",
    async () => ({
      acknowledged: true,
      insertedId: "mock-train-id",
    }),
  );
  const capacity = 360;

  const result = await trainServices.createTrain(
    { ...validTrainRequest, capacity },
    { id: "operator-user-id", role: "OPERATOR" },
  );

  assert.equal(result.status, "success");
  const insertedTrain = insertOne.mock.calls[0]?.arguments[0];
  assert.ok(insertedTrain);
  assert.equal(insertedTrain.capacity, capacity);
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
  for (const capacity of [undefined, 0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    const request = { ...validTrainRequest, capacity };
    if (capacity === undefined) delete request.capacity;
    assert.deepEqual(
      await trainServices.createTrain(request, creator),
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
