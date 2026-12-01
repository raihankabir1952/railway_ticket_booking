
import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export interface Station {
  _id: ObjectId;
  name: string;
  code: string;
  division: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export const stationCollection = db.collection<Station>("stations");
