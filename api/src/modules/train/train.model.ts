import { db } from "../../config/db.ts";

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
  operatorId?: string;
  capacity: number;
  confirmedCount: number;
  createdAt: string;
  updatedAt: string;
}

export const trainCollection = db.collection<Train>('trains')