
import { ObjectId } from "mongodb";
import type { PaginationParams } from "../../lib/pagination.ts";
import { stationCollection, type Station } from "./station.model.ts";

interface CreateStationInput {
  name: string;
  code: string;
  division: string;
}

type UpdateStationInput = Partial<CreateStationInput>;

export type CreateStationResult =
  | { status: "success"; station: Station }
  | { status: "invalid-input"; message: string }
  | { status: "duplicate-name" }
  | { status: "duplicate-code" };

export type UpdateStationResult =
  | { status: "success"; station: Station }
  | { status: "invalid-id" }
  | { status: "not-found" }
  | { status: "invalid-input"; message: string }
  | { status: "duplicate-name" }
  | { status: "duplicate-code" };

function normalize(value: string): string {
  return value.trim().toLocaleLowerCase();
}

function validateStationInput(
  body: unknown,
  partial = false,
):
  | { status: "valid"; value: UpdateStationInput }
  | { status: "invalid-input"; message: string } {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { status: "invalid-input", message: "Request body must be an object." };
  }

  const input = body as Record<string, unknown>;
  const allowedFields = ["name", "code", "division"];

  const unexpectedField = Object.keys(input).find(
    (field) => !allowedFields.includes(field),
  );

  if (unexpectedField) {
    return {
      status: "invalid-input",
      message: `Field '${unexpectedField}' is not allowed.`,
    };
  }

  if (partial && Object.keys(input).length === 0) {
    return {
      status: "invalid-input",
      message: "At least one field is required.",
    };
  }

  const value: UpdateStationInput = {};

  for (const field of allowedFields as (keyof CreateStationInput)[]) {
    if (partial && !(field in input)) continue;

    const fieldValue = input[field];

    if (typeof fieldValue !== "string" || !fieldValue.trim()) {
      return {
        status: "invalid-input",
        message: `${field} must be a non-empty string.`,
      };
    }

    value[field] =
      field === "code"
        ? fieldValue.trim().toUpperCase()
        : fieldValue.trim();
  }

  return { status: "valid", value };
}

const loadAllStations = async (): Promise<Station[]> => {
  return stationCollection.find().sort({ createdAt: -1 }).toArray();
};

// Admin list endpoint: one page of stations plus the unfiltered total.
const loadStationsPage = async (
  params: PaginationParams,
): Promise<{ stations: Station[]; total: number }> => {
  const { page, limit } = params;

  const [stations, total] = await Promise.all([
    stationCollection
      .find()
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    stationCollection.countDocuments(),
  ]);

  return { stations, total };
};

const loadActiveStations = async (): Promise<Station[]> => {
  return stationCollection
    .find({ isActive: true })
    .sort({ name: 1 })
    .toArray();
};

const createStation = async (
  body: unknown,
): Promise<CreateStationResult> => {
  const validation = validateStationInput(body);

  if (validation.status !== "valid") return validation;

  const { name, code, division } = validation.value as CreateStationInput;

  const existingName = await stationCollection.findOne({
    name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
  });

  if (existingName) return { status: "duplicate-name" };

  const existingCode = await stationCollection.findOne({
    code: { $regex: `^${code}$`, $options: "i" },
  });

  if (existingCode) return { status: "duplicate-code" };

  const now = new Date().toISOString();

  const station: Station = {
    _id: new ObjectId(),
    name,
    code,
    division,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };

  const result = await stationCollection.insertOne(station);

  if (!result.acknowledged) {
    throw new Error("Station creation was not acknowledged.");
  }

  return { status: "success", station };
};

const updateStation = async (
  id: string,
  body: unknown,
): Promise<UpdateStationResult> => {
  if (!ObjectId.isValid(id) || !/^[a-f\d]{24}$/i.test(id)) {
    return { status: "invalid-id" };
  }

  const validation = validateStationInput(body, true);
  if (validation.status !== "valid") return validation;

  const stationId = new ObjectId(id);
  const existingStation = await stationCollection.findOne({
    _id: stationId,
  });

  if (!existingStation) return { status: "not-found" };

  const updates = validation.value;

  if (updates.name !== undefined) {
    const duplicateName = await stationCollection.findOne({
      _id: { $ne: stationId },
      name: { $regex: `^${updates.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
    });

    if (duplicateName) return { status: "duplicate-name" };
  }

  if (updates.code !== undefined) {
    const duplicateCode = await stationCollection.findOne({
      _id: { $ne: stationId },
      code: { $regex: `^${updates.code}$`, $options: "i" },
    });

    if (duplicateCode) return { status: "duplicate-code" };
  }

  await stationCollection.updateOne(
    { _id: stationId },
    {
      $set: {
        ...updates,
        updatedAt: new Date().toISOString(),
      },
    },
  );

  const updatedStation = await stationCollection.findOne({
    _id: stationId,
  });

  if (!updatedStation) return { status: "not-found" };

  return { status: "success", station: updatedStation };
};

const updateStationStatus = async (
  id: string,
  isActive: boolean,
): Promise<Station | null> => {
  if (!ObjectId.isValid(id) || !/^[a-f\d]{24}$/i.test(id)) {
    return null;
  }

  const stationId = new ObjectId(id);

  const result = await stationCollection.findOneAndUpdate(
    { _id: stationId },
    {
      $set: {
        isActive,
        updatedAt: new Date().toISOString(),
      },
    },
    { returnDocument: "after" },
  );

  return result ?? null;
};

export default {
  loadAllStations,
  loadStationsPage,
  loadActiveStations,
  createStation,
  updateStation,
  updateStationStatus,
};
