import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export interface BookingTrainReference {
  trainId: string | ObjectId;
}

export const bookingCollection =
  db.collection<BookingTrainReference>("bookings");
