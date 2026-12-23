import { db } from "../../config/db.ts";

export interface CoachInventoryRecord {
  // Deterministic id `${trainId}:${journeyDate}:${coachKey}` prevents
  // duplicate train/date/coach records.
  _id: string;
  trainId: string;
  journeyDate: string;
  coachLabel: string;
  coachKey: string;
  capacity: number;
  createdAt: Date;
  updatedAt: Date;
}

export const coachInventoryCollection =
  db.collection<CoachInventoryRecord>("coachInventory");

export function normalizeCoachLabel(label: string): string {
  return label.trim().toLocaleUpperCase();
}

export function coachInventoryId(
  trainId: string,
  journeyDate: string,
  coachKey: string,
): string {
  return `${trainId}:${journeyDate}:${coachKey}`;
}

export async function ensureCoachInventoryIndexes(): Promise<void> {
  await coachInventoryCollection.createIndexes([
    {
      key: { trainId: 1, journeyDate: 1 },
      name: "train_date",
    },
    {
      key: { trainId: 1, journeyDate: 1, coachKey: 1 },
      name: "uniq_train_date_coach",
      unique: true,
    },
  ]);
}
