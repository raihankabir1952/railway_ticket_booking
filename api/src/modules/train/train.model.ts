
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

export interface TrainCoach {
  label: string;
  seatCapacity: number;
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
  // Optional for legacy trains created before coach configuration existed.
  coaches?: TrainCoach[];
  // Total seat capacity. Derived from coaches when coaches are configured.
  capacity: number;
  confirmedCount: number;
  createdAt: string;
  updatedAt: string;
}

export const trainCollection = db.collection<Train>("trains");
