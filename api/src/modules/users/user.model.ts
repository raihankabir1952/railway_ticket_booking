import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export type UserRole = "PASSENGER" | "OPERATOR" | "ADMIN";

export interface User {
  _id: ObjectId;
  name: string;
  email: string;
  phoneNumber?: string;
  role: UserRole;
  emailVerified: boolean;
  image?: string;
  createdAt: Date;
  updatedAt: Date;
}

export const userCollection = db.collection<User>("user");