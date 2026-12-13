import { ObjectId } from "mongodb";
import type { PaginationParams } from "../../lib/pagination.ts";
import { userCollection, type User, type UserRole } from "./user.model.ts";

export type ChangeUserRoleResult =
  | { status: "success" }
  | { status: "invalid-id" }
  | { status: "invalid-role" }
  | { status: "self-role-change" }
  | { status: "not-found" }
  | { status: "database-failure" };

const loadUsersPage = async (
  params: PaginationParams,
): Promise<{ users: User[]; total: number }> => {
  const { page, limit } = params;

  const [users, total] = await Promise.all([
    userCollection
      .find()
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    userCollection.countDocuments(),
  ]);

  return { users, total };
};

function isUserRole(role: unknown): role is UserRole {
  return role === "PASSENGER" || role === "OPERATOR" || role === "ADMIN";
}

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
  loadUsersPage,
  changeUserRole,
};