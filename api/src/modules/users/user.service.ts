import { ObjectId } from "mongodb";
import type { PaginationParams } from "../../lib/pagination.ts";
import {
  userCollection,
  type ProfileField,
  type ProfilePatch,
  type User,
  type UserProfile,
  type UserRole,
} from "./user.model.ts";

export type ChangeUserRoleResult =
  | { status: "success" }
  | { status: "invalid-id" }
  | { status: "invalid-role" }
  | { status: "self-role-change" }
  | { status: "not-found" }
  | { status: "database-failure" };

export type UpdateOwnProfileResult =
  | { status: "success"; profile: UserProfile }
  | { status: "invalid"; message: string }
  | { status: "invalid-id" }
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

const PROFILE_FIELDS: readonly ProfileField[] = [
  "name",
  "phoneNumber",
  "city",
  "address",
];

function isProfileField(key: string): key is ProfileField {
  return (PROFILE_FIELDS as readonly string[]).includes(key);
}

function validateProfileValue(
  field: ProfileField,
  value: string,
): string | null {
  switch (field) {
    case "name":
      if (!value) return "Full name is required.";
      if (value.length < 2) return "Full name must be at least 2 characters.";
      if (value.length > 100)
        return "Full name must be 100 characters or fewer.";
      return null;
    case "phoneNumber": {
      if (!value) return "Phone number is required.";
      if (value.length < 7 || value.length > 20)
        return "Phone number must be between 7 and 20 characters.";
      if (!/^\+?[\d\s\-()]+$/.test(value))
        return "Phone number may only contain digits, spaces, and + - ( ) characters.";
      const digits = value.replace(/\D/g, "");
      if (digits.length < 7 || digits.length > 15)
        return "Phone number must contain between 7 and 15 digits.";
      return null;
    }
    case "city":
      if (value.length > 80) return "City must be 80 characters or fewer.";
      return null;
    case "address":
      if (value.length > 250)
        return "Address must be 250 characters or fewer.";
      return null;
  }
}

function toUserProfile(user: User): UserProfile {
  return {
    name: user.name,
    email: user.email,
    phoneNumber: user.phoneNumber ?? "",
    city: user.city ?? "",
    address: user.address ?? "",
    role: user.role,
    createdAt: user.createdAt
      ? new Date(user.createdAt).toISOString()
      : null,
  };
}

/**
 * Updates only the caller's own profile. The target user always comes from
 * the authenticated session; email, role, and identifiers in the request body
 * are rejected instead of applied.
 */
const updateOwnProfile = async (
  userId: string,
  body: unknown,
): Promise<UpdateOwnProfileResult> => {
  if (!ObjectId.isValid(userId)) {
    return { status: "invalid-id" };
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { status: "invalid", message: "Invalid request body." };
  }

  const updates: ProfilePatch = {};

  for (const [key, rawValue] of Object.entries(body)) {
    if (!isProfileField(key)) {
      return {
        status: "invalid",
        message: `Field "${key}" cannot be updated.`,
      };
    }

    if (typeof rawValue !== "string") {
      return { status: "invalid", message: `${key} must be a string.` };
    }

    const value = rawValue.trim();
    const message = validateProfileValue(key, value);

    if (message) {
      return { status: "invalid", message };
    }

    updates[key] = value;
  }

  if (Object.keys(updates).length === 0) {
    return { status: "invalid", message: "No fields to update." };
  }

  const targetId = new ObjectId(userId);

  const result = await userCollection.updateOne(
    { _id: targetId },
    {
      $set: {
        ...updates,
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

  const user = await userCollection.findOne({ _id: targetId });

  if (!user) {
    return { status: "not-found" };
  }

  return { status: "success", profile: toUserProfile(user) };
};

export default {
  loadUsersPage,
  changeUserRole,
  updateOwnProfile,
};