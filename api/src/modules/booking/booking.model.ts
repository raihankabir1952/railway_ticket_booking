
import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export type BookingStatus =
  | "PENDING_PAYMENT"
  | "CONFIRMED"
  | "PAID_UNCONFIRMED"
  | "CANCELLED"
  | "EXPIRED";

export interface Booking {
  _id: ObjectId;

  passengerId: string;
  trainId: string;

  fromStationId: ObjectId;
  fromStationName: string;
  fromStopIndex: number;

  toStationId: ObjectId;
  toStationName: string;
  toStopIndex: number;

  journeyDate: string;

  quantity: number;

  // Optional for bookings created before coach selection existed (or on
  // legacy trains without configured coaches).
  coachKey?: string;
  coachLabel?: string;

  farePerTicketMinor: number;
  totalFareMinor: number;

  status: BookingStatus;

  expiresAt: Date;

  createdAt: Date;
  updatedAt: Date;
}

export const bookingCollection =
  db.collection<Booking>("bookings");

  export interface BookingLock {
  _id: string;
  trainId: string;
  journeyDate: string;
  version: number;
}

export const bookingLocksCollection =
  db.collection<BookingLock>("bookingLocks");