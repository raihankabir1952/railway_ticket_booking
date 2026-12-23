import { ObjectId, type ClientSession } from "mongodb";
import { client } from "../../config/db.ts";
import { bookingCollection, bookingLocksCollection } from "../booking/booking.model.ts";
import {
  activeBookingFilter,
  calculateDateBookingDemand,
  getRouteSegmentCount,
} from "../booking/booking-capacity.ts";
import { trainCollection, type Train, type TrainCoach } from "../train/train.model.ts";
import {
  coachInventoryCollection,
  coachInventoryId,
  normalizeCoachLabel,
  type CoachInventoryRecord,
} from "./coach-inventory.model.ts";

export interface EffectiveCoachCapacity {
  label: string;
  defaultCapacity: number;
  capacity: number;
  isOverride: boolean;
}

export interface EffectiveDateCapacity {
  totalCapacity: number;
  defaultTotalCapacity: number;
  coaches: EffectiveCoachCapacity[];
}

export interface DateInventorySummary {
  journeyDate: string;
  coaches: EffectiveCoachCapacity[];
  defaultTotalCapacity: number;
  totalCapacity: number;
  confirmedSeats: number;
  reservedSeats: number;
  occupiedSeats: number;
  availableSeats: number;
}

export interface InventoryTrainSummary {
  id: string;
  name: string;
  number: string;
  capacity: number;
  coaches: TrainCoach[];
}

export type GetTrainInventoryResult =
  | {
      status: "success";
      train: InventoryTrainSummary;
      legacy: boolean;
      days: DateInventorySummary[];
    }
  | { status: "invalid-id" }
  | { status: "invalid-input"; message: string }
  | { status: "not-found" };

export type UpdateDateInventoryResult =
  | { status: "success"; summary: DateInventorySummary }
  | { status: "invalid-id" }
  | { status: "invalid-input"; message: string }
  | { status: "not-found" }
  | {
      status: "capacity-conflict";
      journeyDate: string;
      requiredCapacity: number;
      requestedCapacity: number;
    };

interface InventoryRange {
  from?: string;
  to?: string;
}

interface RequestedCoachCapacity {
  label: string;
  capacity: number;
}

const MAX_INVENTORY_RANGE_DAYS = 31;
const DEFAULT_INVENTORY_RANGE_DAYS = 7;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function addDays(dateValue: string, days: number): string {
  const [year, month, day] = dateValue.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

function getTodayInDhaka(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const valueOf = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${valueOf("year")}-${valueOf("month")}-${valueOf("day")}`;
}

function buildDateRange(
  range: InventoryRange,
):
  | { status: "valid"; dates: string[] }
  | { status: "invalid-input"; message: string } {
  const { from, to } = range;

  if (from !== undefined && !isValidCalendarDate(from)) {
    return {
      status: "invalid-input",
      message: "from must be a valid date in YYYY-MM-DD format.",
    };
  }

  if (to !== undefined && !isValidCalendarDate(to)) {
    return {
      status: "invalid-input",
      message: "to must be a valid date in YYYY-MM-DD format.",
    };
  }

  let start: string;
  let end: string;

  if (from === undefined && to === undefined) {
    start = getTodayInDhaka();
    end = addDays(start, DEFAULT_INVENTORY_RANGE_DAYS - 1);
  } else if (from !== undefined && to === undefined) {
    start = from;
    end = from;
  } else if (from === undefined && to !== undefined) {
    start = to as string;
    end = to;
  } else {
    start = from as string;
    end = to as string;
  }

  if (start > end) {
    return {
      status: "invalid-input",
      message: "from must be on or before to.",
    };
  }

  const dates: string[] = [];
  let current = start;

  while (current <= end) {
    dates.push(current);
    if (dates.length > MAX_INVENTORY_RANGE_DAYS) {
      return {
        status: "invalid-input",
        message: `Inventory range cannot exceed ${MAX_INVENTORY_RANGE_DAYS} days.`,
      };
    }
    current = addDays(current, 1);
  }

  return { status: "valid", dates };
}

function getDefaultTotalCapacity(coaches: TrainCoach[]): number {
  return coaches.reduce((total, coach) => total + coach.seatCapacity, 0);
}

function resolveCapacityFromRecords(
  train: Train,
  records: CoachInventoryRecord[],
): EffectiveDateCapacity {
  const coaches = train.coaches ?? [];

  if (coaches.length === 0) {
    return {
      totalCapacity: train.capacity,
      defaultTotalCapacity: train.capacity,
      coaches: [],
    };
  }

  const recordsByKey = new Map(
    records.map((record) => [record.coachKey, record]),
  );

  const resolvedCoaches: EffectiveCoachCapacity[] = coaches.map((coach) => {
    const coachKey = normalizeCoachLabel(coach.label);
    const record = recordsByKey.get(coachKey);
    const storedCapacity =
      record && Number.isSafeInteger(record.capacity)
        ? record.capacity
        : coach.seatCapacity;
    const capacity = Math.min(
      Math.max(0, storedCapacity),
      coach.seatCapacity,
    );

    return {
      label: coach.label,
      defaultCapacity: coach.seatCapacity,
      capacity,
      isOverride: record !== undefined,
    };
  });

  return {
    totalCapacity: resolvedCoaches.reduce(
      (total, coach) => total + coach.capacity,
      0,
    ),
    defaultTotalCapacity: getDefaultTotalCapacity(coaches),
    coaches: resolvedCoaches,
  };
}

export function resolveEffectiveDateCapacityFromRecords(
  train: Train,
  records: CoachInventoryRecord[],
): EffectiveDateCapacity {
  return resolveCapacityFromRecords(train, records);
}

export async function resolveEffectiveDateCapacity(
  train: Train,
  journeyDate: string,
  session?: ClientSession,
): Promise<EffectiveDateCapacity> {
  if (!train.coaches?.length) {
    return {
      totalCapacity: train.capacity,
      defaultTotalCapacity: train.capacity,
      coaches: [],
    };
  }

  const records = await coachInventoryCollection
    .find(
      { trainId: train._id, journeyDate },
      session ? { session } : {},
    )
    .toArray();

  return resolveCapacityFromRecords(train, records);
}

function validateUpdateBody(
  body: unknown,
):
  | { status: "valid"; value: RequestedCoachCapacity[] }
  | { status: "invalid-input"; message: string } {
  if (!isRecord(body)) {
    return {
      status: "invalid-input",
      message: "Request body must be an object.",
    };
  }

  const unexpectedField = Object.keys(body).find((field) => field !== "coaches");
  if (unexpectedField) {
    return {
      status: "invalid-input",
      message: `Field '${unexpectedField}' is not allowed.`,
    };
  }

  if (!Array.isArray(body.coaches) || body.coaches.length === 0) {
    return {
      status: "invalid-input",
      message: "coaches must be a non-empty array.",
    };
  }

  const updates: RequestedCoachCapacity[] = [];
  const seenLabels = new Set<string>();

  for (const entry of body.coaches) {
    if (!isRecord(entry)) {
      return {
        status: "invalid-input",
        message: "Each coach entry must include label and capacity.",
      };
    }

    const entryUnexpectedField = Object.keys(entry).find(
      (field) => field !== "label" && field !== "capacity",
    );
    if (entryUnexpectedField) {
      return {
        status: "invalid-input",
        message: `Coach field '${entryUnexpectedField}' is not allowed.`,
      };
    }

    if (typeof entry.label !== "string" || !entry.label.trim()) {
      return {
        status: "invalid-input",
        message: "Each coach label is required and must be a non-empty string.",
      };
    }

    if (
      typeof entry.capacity !== "number" ||
      !Number.isSafeInteger(entry.capacity) ||
      entry.capacity < 0
    ) {
      return {
        status: "invalid-input",
        message: "Each coach capacity must be a non-negative integer.",
      };
    }

    const label = entry.label.trim();
    const coachKey = normalizeCoachLabel(label);

    if (seenLabels.has(coachKey)) {
      return {
        status: "invalid-input",
        message: "Duplicate coach labels are not allowed.",
      };
    }
    seenLabels.add(coachKey);

    updates.push({ label, capacity: entry.capacity });
  }

  return { status: "valid", value: updates };
}

async function loadOwnedTrain(
  trainId: string,
  operatorId: string,
): Promise<Train | null> {
  return trainCollection.findOne({
    _id: trainId.toLowerCase(),
    operatorId,
  });
}

async function ensureJourneyLock(
  trainId: string,
  journeyDate: string,
): Promise<string> {
  const lockId = `${trainId}:${journeyDate}`;

  try {
    await bookingLocksCollection.updateOne(
      { _id: lockId },
      {
        $setOnInsert: {
          trainId,
          journeyDate,
          version: 0,
        },
      },
      { upsert: true },
    );
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) {
      throw error;
    }
  }

  return lockId;
}

const getTrainInventory = async (
  trainId: string,
  operatorId: string,
  range: InventoryRange = {},
): Promise<GetTrainInventoryResult> => {
  if (!/^[a-f\d]{24}$/i.test(trainId) || !ObjectId.isValid(trainId)) {
    return { status: "invalid-id" };
  }

  const dateRange = buildDateRange(range);
  if (dateRange.status !== "valid") {
    return dateRange;
  }

  const normalizedTrainId = trainId.toLowerCase();
  const train = await loadOwnedTrain(normalizedTrainId, operatorId);
  if (!train) {
    return { status: "not-found" };
  }

  const dates = dateRange.dates;
  const hasCoaches = (train.coaches?.length ?? 0) > 0;
  const now = new Date();

  const [records, bookings] = await Promise.all([
    hasCoaches
      ? coachInventoryCollection
          .find({
            trainId: normalizedTrainId,
            journeyDate: { $in: dates },
          })
          .toArray()
      : Promise.resolve([]),
    bookingCollection
      .find({
        trainId: normalizedTrainId,
        journeyDate: { $in: dates },
        ...activeBookingFilter(now),
      })
      .toArray(),
  ]);

  const recordsByDate = new Map<string, CoachInventoryRecord[]>();
  for (const record of records) {
    const dateRecords = recordsByDate.get(record.journeyDate) ?? [];
    dateRecords.push(record);
    recordsByDate.set(record.journeyDate, dateRecords);
  }

  const bookingsByDate = new Map<string, typeof bookings>();
  for (const booking of bookings) {
    const dateBookings = bookingsByDate.get(booking.journeyDate) ?? [];
    dateBookings.push(booking);
    bookingsByDate.set(booking.journeyDate, dateBookings);
  }

  const segmentCount = getRouteSegmentCount(train.route?.length);

  const days: DateInventorySummary[] = dates.map((journeyDate) => {
    const effectiveCapacity = resolveCapacityFromRecords(
      train,
      recordsByDate.get(journeyDate) ?? [],
    );
    const demand = calculateDateBookingDemand(
      bookingsByDate.get(journeyDate) ?? [],
      segmentCount,
      now,
    );

    return {
      journeyDate,
      coaches: effectiveCapacity.coaches,
      defaultTotalCapacity: effectiveCapacity.defaultTotalCapacity,
      totalCapacity: effectiveCapacity.totalCapacity,
      confirmedSeats: demand.confirmedSeats,
      reservedSeats: demand.reservedSeats,
      occupiedSeats: demand.occupiedSeats,
      availableSeats: Math.max(
        0,
        effectiveCapacity.totalCapacity - demand.occupiedSeats,
      ),
    };
  });

  return {
    status: "success",
    train: {
      id: train._id,
      name: train.name,
      number: train.number,
      capacity: train.capacity,
      coaches: train.coaches ?? [],
    },
    legacy: !hasCoaches,
    days,
  };
};

const updateDateInventory = async (
  trainId: string,
  operatorId: string,
  journeyDate: string,
  body: unknown,
): Promise<UpdateDateInventoryResult> => {
  if (!/^[a-f\d]{24}$/i.test(trainId) || !ObjectId.isValid(trainId)) {
    return { status: "invalid-id" };
  }

  if (!isValidCalendarDate(journeyDate)) {
    return {
      status: "invalid-input",
      message: "journeyDate must be a valid date in YYYY-MM-DD format.",
    };
  }

  const validation = validateUpdateBody(body);
  if (validation.status !== "valid") {
    return validation;
  }

  const normalizedTrainId = trainId.toLowerCase();
  const train = await loadOwnedTrain(normalizedTrainId, operatorId);
  if (!train) {
    return { status: "not-found" };
  }

  const coaches = train.coaches ?? [];
  if (coaches.length === 0) {
    return {
      status: "invalid-input",
      message:
        "Legacy trains without coach configuration cannot have date-wise coach inventory. Edit the train to add coaches first.",
    };
  }

  const coachesByKey = new Map(
    coaches.map((coach) => [normalizeCoachLabel(coach.label), coach]),
  );

  const requestedUpdates: Array<{
    coach: TrainCoach;
    coachKey: string;
    capacity: number;
  }> = [];

  for (const update of validation.value) {
    const coachKey = normalizeCoachLabel(update.label);
    const coach = coachesByKey.get(coachKey);

    if (!coach) {
      return {
        status: "invalid-input",
        message: `Coach '${update.label}' does not exist on this train.`,
      };
    }

    if (update.capacity > coach.seatCapacity) {
      return {
        status: "invalid-input",
        message: `Capacity for coach ${coach.label} cannot exceed its default capacity of ${coach.seatCapacity}.`,
      };
    }

    requestedUpdates.push({
      coach,
      coachKey,
      capacity: update.capacity,
    });
  }

  const lockId = await ensureJourneyLock(normalizedTrainId, journeyDate);
  const now = new Date();
  const session = client.startSession();

  try {
    const result = await session.withTransaction(
      async (): Promise<UpdateDateInventoryResult> => {
        // Serialize inventory changes and booking reservations for this
        // train/date so capacity cannot be reduced below active demand.
        await bookingLocksCollection.updateOne(
          { _id: lockId },
          { $inc: { version: 1 } },
          { session },
        );

        // Run transaction reads sequentially; MongoDB does not support
        // parallel operations on the same session.
        const existingRecords = await coachInventoryCollection
          .find({ trainId: normalizedTrainId, journeyDate }, { session })
          .toArray();
        const bookings = await bookingCollection
          .find(
            {
              trainId: normalizedTrainId,
              journeyDate,
              ...activeBookingFilter(now),
            },
            { session },
          )
          .toArray();

        const existingByKey = new Map(
          existingRecords.map((record) => [record.coachKey, record]),
        );
        const requestedByKey = new Map(
          requestedUpdates.map((update) => [
            update.coachKey,
            update.capacity,
          ]),
        );

        const finalCoaches: EffectiveCoachCapacity[] = coaches.map((coach) => {
          const coachKey = normalizeCoachLabel(coach.label);
          const requestedCapacity = requestedByKey.get(coachKey);

          if (requestedCapacity !== undefined) {
            return {
              label: coach.label,
              defaultCapacity: coach.seatCapacity,
              capacity: requestedCapacity,
              isOverride: true,
            };
          }

          const existingRecord = existingByKey.get(coachKey);
          const storedCapacity =
            existingRecord && Number.isSafeInteger(existingRecord.capacity)
              ? existingRecord.capacity
              : coach.seatCapacity;

          return {
            label: coach.label,
            defaultCapacity: coach.seatCapacity,
            capacity: Math.min(
              Math.max(0, storedCapacity),
              coach.seatCapacity,
            ),
            isOverride: existingRecord !== undefined,
          };
        });

        const totalCapacity = finalCoaches.reduce(
          (total, coach) => total + coach.capacity,
          0,
        );
        const segmentCount = getRouteSegmentCount(train.route?.length);
        const demand = calculateDateBookingDemand(
          bookings,
          segmentCount,
          now,
        );

        if (totalCapacity < demand.occupiedSeats) {
          return {
            status: "capacity-conflict",
            journeyDate,
            requiredCapacity: demand.occupiedSeats,
            requestedCapacity: totalCapacity,
          };
        }

        const updatedAt = new Date();

        for (const update of requestedUpdates) {
          const inventoryId = coachInventoryId(
            normalizedTrainId,
            journeyDate,
            update.coachKey,
          );

          await coachInventoryCollection.updateOne(
            { _id: inventoryId },
            {
              $set: {
                trainId: normalizedTrainId,
                journeyDate,
                coachLabel: update.coach.label,
                coachKey: update.coachKey,
                capacity: update.capacity,
                updatedAt,
              },
              $setOnInsert: {
                createdAt: updatedAt,
              },
            },
            { upsert: true, session },
          );
        }

        return {
          status: "success",
          summary: {
            journeyDate,
            coaches: finalCoaches,
            defaultTotalCapacity: getDefaultTotalCapacity(coaches),
            totalCapacity,
            confirmedSeats: demand.confirmedSeats,
            reservedSeats: demand.reservedSeats,
            occupiedSeats: demand.occupiedSeats,
            availableSeats: Math.max(
              0,
              totalCapacity - demand.occupiedSeats,
            ),
          },
        };
      },
    );

    return (
      result ?? {
        status: "invalid-input",
        message: "Inventory transaction could not be completed.",
      }
    );
  } finally {
    await session.endSession();
  }
};

export default {
  getTrainInventory,
  updateDateInventory,
};
