import { ObjectId } from "mongodb";
import { userCollection, type User, type UserRole } from "./user.model.ts";

export type ChangeUserRoleResult =
  | { status: "success" }
  | { status: "invalid-id" }
  | { status: "invalid-role" }
  | { status: "self-role-change" }
  | { status: "not-found" }
  | { status: "database-failure" };

export type LoadAllUsersResult =
  | { status: "success"; users: User[] }
  | { status: "invalid-role" };

function isUserRole(role: unknown): role is UserRole {
  return role === "PASSENGER" || role === "OPERATOR" || role === "ADMIN";
}

const loadAllUsers = async (role: unknown): Promise<LoadAllUsersResult> => {
  if (role !== undefined && !isUserRole(role)) {
    return { status: "invalid-role" };
  }

  const filter = role === undefined ? {} : { role };
  const users = await userCollection
    .find(filter)
    .sort({ createdAt: -1 })
    .toArray();

  return { status: "success", users };
};

const changeUserRole = async (
  userId: string,
  role: unknown,
  requesterId: string,
): Promise<ChangeUserRoleResult> => {
  if (!ObjectId.isValid(userId)) {
    return { status: "invalid-id" };
  }

  if (!isUserRole(role)) {
    return { status: "invalid-role" };
  }

  const targetId = new ObjectId(userId);

  if (targetId.toHexString() === requesterId.toLowerCase()) {
    return { status: "self-role-change" };
  }

  const result = await userCollection.updateOne(
    { _id: targetId },
    {
      $set: {
        role,
        updatedAt: new Date(),
      },
    },
  );

  if (!result.acknowledged) {
    return { status: "database-failure" };
  }

  if (result.matchedCount === 0) {
    return { status: "not-found" };
  }

  return { status: "success" };
};

export default {
  loadAllUsers,
  changeUserRole,
};