import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export const USER_ROLES = ["PASSENGER", "OPERATOR", "ADMIN"] as const;

export type UserRole = (typeof USER_ROLES)[number];

export function isUserRole(value: unknown): value is UserRole {
  return (
    typeof value === "string" &&
    (USER_ROLES as readonly string[]).includes(value)
  );
}

export interface User {
  _id: ObjectId;
  name: string;
  email: string;
  phoneNumber?: string;
  address?: string;
  city?: string;
  role: UserRole;
  emailVerified: boolean;
  image?: string;
  createdAt: Date;
  updatedAt: Date;
}

/** Profile fields a user is allowed to edit about their own account. */
export type ProfileField = "name" | "phoneNumber" | "city" | "address";

export type ProfilePatch = Partial<Record<ProfileField, string>>;

/** Safe projection of a user document returned to its owner. */
export interface UserProfile {
  name: string;
  email: string;
  phoneNumber: string;
  city: string;
  address: string;
  role: UserRole;
  createdAt: string | null;
}

export const userCollection = db.collection<User>("user");