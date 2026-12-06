
import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export type StationRequestStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED";

export interface StationRequest {
  _id: ObjectId;
  name: string;
  code: string;
  division: string;
  requestedBy: string;
  status: StationRequestStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export const stationRequestCollection =
  db.collection<StationRequest>("station_requests");
