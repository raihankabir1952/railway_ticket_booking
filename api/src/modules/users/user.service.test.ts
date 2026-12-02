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
