
import { db } from "../../config/db.ts";
import type { ObjectId } from "mongodb";

export type TrainStatus = "ACTIVE" | "INACTIVE";

export type TrainOffDay =
  | "SATURDAY"
  | "SUNDAY"
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY"
  | "FRIDAY";

export interface TrainRouteStop {
  stationId: ObjectId;
  arrivalTime?: string | null;
  departureTime?: string | null;
  fareFromPreviousMinor: number;
}

export interface Train {
  _id: string;
  name: string;
  number: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  timezone: "Asia/Dhaka";
  fare: {
    amountMinor: number;
    currency: "BDT";
  };
  route?: TrainRouteStop[];
  status: TrainStatus;
  offDays?: TrainOffDay[];
  operatorId?: string;
  capacity: number;
  confirmedCount: number;
  createdAt: string;
  updatedAt: string;
}

export const trainCollection = db.collection<Train>("trains");
