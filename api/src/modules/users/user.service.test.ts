import assert from "node:assert/strict";
import { test } from "node:test";
import { ObjectId, type UpdateResult } from "mongodb";
import { userCollection, type User } from "./user.model.ts";
import userServices from "./user.service.ts";

function updateResult(
  matchedCount: number,
  acknowledged = true,
): UpdateResult<User> {
  return {
    acknowledged,
    matchedCount,
    modifiedCount: matchedCount,
    upsertedCount: 0,
    upsertedId: null,
  };
}

test("rejects invalid IDs, roles, and self-role changes without writing", async (t) => {
  const updateOne = t.mock.method(
    userCollection,
    "updateOne",
    async () => updateResult(1),
  );
  const requesterId = new ObjectId().toHexString();

  assert.deepEqual(
    await userServices.changeUserRole("not-an-object-id", "OPERATOR", requesterId),
    { status: "invalid-id" },
  );
  assert.deepEqual(
    await userServices.changeUserRole(
      new ObjectId().toHexString(),
      "SUPERVISOR",
      requesterId,
    ),
    { status: "invalid-role" },
  );
  assert.deepEqual(
    await userServices.changeUserRole(requesterId, "ADMIN", requesterId),
    { status: "self-role-change" },
  );
  assert.equal(updateOne.mock.callCount(), 0);
});

test("updates an existing user's role and updatedAt", async (t) => {
  const updateOne = t.mock.method(
    userCollection,
    "updateOne",
    async () => updateResult(1),
  );
  const userId = new ObjectId().toHexString();
  const requesterId = new ObjectId().toHexString();

  assert.deepEqual(
    await userServices.changeUserRole(userId, "OPERATOR", requesterId),
    { status: "success" },
  );
  assert.equal(updateOne.mock.callCount(), 1);

  const update = updateOne.mock.calls[0]?.arguments[1];
  assert.ok(update && !Array.isArray(update) && "$set" in update);
  const setFields = update.$set;
  assert.ok(setFields);
  assert.equal(setFields.role, "OPERATOR");
  assert.ok(setFields.updatedAt instanceof Date);
});

test("distinguishes missing users and unacknowledged database updates", async (t) => {
  const userId = new ObjectId().toHexString();
  const requesterId = new ObjectId().toHexString();
  let nextResult = updateResult(0);

  t.mock.method(userCollection, "updateOne", async () => nextResult);
  assert.deepEqual(
    await userServices.changeUserRole(userId, "OPERATOR", requesterId),
    { status: "not-found" },
  );

  nextResult = updateResult(0, false);
  assert.deepEqual(
    await userServices.changeUserRole(userId, "OPERATOR", requesterId),
    { status: "database-failure" },
  );
});

test("rejects invalid profile payloads without writing", async (t) => {
  const updateOne = t.mock.method(
    userCollection,
    "updateOne",
    async () => updateResult(1),
  );
  const userId = new ObjectId().toHexString();
  const longText = "x".repeat(300);

  const rejected: Array<[unknown, RegExp]> = [
    ["not-an-object", /Invalid request body/],
    [null, /Invalid request body/],
    [[], /Invalid request body/],
    [undefined, /Invalid request body/],
    [{}, /No fields to update/],
    [{ name: "  " }, /Full name is required/],
    [{ name: "A" }, /at least 2 characters/],
    [{ name: longText }, /100 characters or fewer/],
    [{ phoneNumber: "abc12" }, /between 7 and 20 characters/],
    [{ phoneNumber: "call-me" }, /digits, spaces/],
    [{ phoneNumber: "1234567890123456" }, /between 7 and 15 digits/],
    [{ city: longText }, /City must be 80/],
    [{ address: longText }, /Address must be 250/],
    [{ name: 123 }, /must be a string/],
    [{ email: "someone@example.com" }, /cannot be updated/],
    [{ role: "ADMIN" }, /cannot be updated/],
    [{ _id: userId }, /cannot be updated/],
    [
      { name: "Valid Name", phoneNumber: "+880 1712345678", role: "ADMIN" },
      /cannot be updated/,
    ],
  ];

  for (const [body, expected] of rejected) {
    const result = await userServices.updateOwnProfile(userId, body);
    assert.equal(result.status, "invalid");
    assert.ok(
      result.status === "invalid" && expected.test(result.message),
      `expected a validation failure matching ${expected} for ${JSON.stringify(body)}`,
    );
  }

  assert.equal(updateOne.mock.callCount(), 0);
});

test("updates only allowed profile fields and returns the profile", async (t) => {
  const userId = new ObjectId();
  // Simulates the document as stored after the update is applied.
  const updatedUser: User = {
    _id: userId,
    name: "Rahim Uddin",
    email: "rahim@example.com",
    phoneNumber: "+880 1812345678",
    address: "Flat B, Block C",
    city: "Chattogram",
    role: "PASSENGER",
    emailVerified: false,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-02T00:00:00.000Z"),
  };

  const updateOne = t.mock.method(
    userCollection,
    "updateOne",
    async () => updateResult(1),
  );
  t.mock.method(userCollection, "findOne", async () => updatedUser);

  const result = await userServices.updateOwnProfile(userId.toHexString(), {
    name: "  Rahim Uddin  ",
    phoneNumber: "+880 1812345678",
    city: "  Chattogram  ",
    address: "Flat B, Block C",
  });

  assert.equal(result.status, "success");

  const update = updateOne.mock.calls[0]?.arguments[1];
  assert.ok(update && !Array.isArray(update) && "$set" in update);
  const setFields = update.$set;
  assert.ok(setFields);
  assert.equal(setFields.name, "Rahim Uddin");
  assert.equal(setFields.phoneNumber, "+880 1812345678");
  assert.equal(setFields.city, "Chattogram");
  assert.equal(setFields.address, "Flat B, Block C");
  assert.ok(setFields.updatedAt instanceof Date);
  assert.ok(!("email" in setFields));
  assert.ok(!("role" in setFields));
  assert.ok(!("_id" in setFields));

  if (result.status === "success") {
    assert.deepEqual(result.profile, {
      name: "Rahim Uddin",
      email: "rahim@example.com",
      phoneNumber: "+880 1812345678",
      city: "Chattogram",
      address: "Flat B, Block C",
      role: "PASSENGER",
      createdAt: "2026-01-01T00:00:00.000Z",
    });
  }
});

test("reports missing users and failed profile writes", async (t) => {
  const userId = new ObjectId().toHexString();
  const body = { name: "Rahim Uddin" };

  assert.deepEqual(
    await userServices.updateOwnProfile("not-an-object-id", body),
    { status: "invalid-id" },
  );

  let nextResult = updateResult(0);
  t.mock.method(userCollection, "updateOne", async () => nextResult);
  assert.deepEqual(await userServices.updateOwnProfile(userId, body), {
    status: "not-found",
  });

  nextResult = updateResult(0, false);
  assert.deepEqual(await userServices.updateOwnProfile(userId, body), {
    status: "database-failure",
  });

  nextResult = updateResult(1);
  t.mock.method(userCollection, "findOne", async () => null);
  assert.deepEqual(await userServices.updateOwnProfile(userId, body), {
    status: "not-found",
  });
});
