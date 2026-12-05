
import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export type BookingStatus =
  | "PENDING_PAYMENT"
  | "CONFIRMED"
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