
import { ObjectId } from "mongodb";
import type { PaginationParams } from "../../lib/pagination.ts";
import { stationCollection } from "../station/station.model.ts";
import {
    stationRequestCollection,
    type StationRequest,
} from "./station-request.model.ts";

interface CreateStationRequestInput {
    name: string;
    code: string;
    division: string;
}

export type CreateStationRequestResult =
    | { status: "success"; request: StationRequest }
    | { status: "invalid-input"; message: string }
    | { status: "duplicate-name" }
    | { status: "duplicate-code" }
    | { status: "duplicate-request" };

const normalize = (value: string) => value.trim().toLowerCase();

const validateRequestInput = (
    body: unknown,
):
    | { status: "valid"; value: CreateStationRequestInput }
    | { status: "invalid-input"; message: string } => {
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
        return {
            status: "invalid-input",
            message: "Request body must be an object.",
        };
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

    const value: CreateStationRequestInput = {
        name: "",
        code: "",
        division: "",
    };

    for (const field of allowedFields as (keyof CreateStationRequestInput)[]) {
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
};

// Admin list endpoint: one page of requests (newest first) plus the total.
const loadStationRequestsPage = async (
    params: PaginationParams,
): Promise<{ requests: StationRequest[]; total: number }> => {
    const { page, limit } = params;

    const [requests, total] = await Promise.all([
        stationRequestCollection
            .find()
            .sort({ createdAt: -1, _id: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .toArray(),
        stationRequestCollection.countDocuments(),
    ]);

    return { requests, total };
};


export type ReviewStationRequestResult =
  | { status: "success"; request: StationRequest }
  | { status: "invalid-id" }
  | { status: "not-found" }
  | { status: "already-reviewed" }
  | { status: "duplicate-name" }
  | { status: "duplicate-code" };

const approveStationRequest = async (
  id: string,
  adminId: string,
): Promise<ReviewStationRequestResult> => {
  if (!/^[a-f\d]{24}$/i.test(id) || !ObjectId.isValid(id)) {
    return { status: "invalid-id" };
  }

  const requestId = new ObjectId(id);

  const request = await stationRequestCollection.findOne({
    _id: requestId,
  });

  if (!request) return { status: "not-found" };

  if (request.status !== "PENDING") {
    return { status: "already-reviewed" };
  }

  const existingName = await stationCollection.findOne({
    name: { $regex: `^${request.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
  });

  if (existingName) return { status: "duplicate-name" };

  const existingCode = await stationCollection.findOne({
    code: { $regex: `^${request.code}$`, $options: "i" },
  });

  if (existingCode) return { status: "duplicate-code" };

  const now = new Date().toISOString();

  await stationCollection.insertOne({
    _id: new ObjectId(),
    name: request.name,
    code: request.code,
    division: request.division,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  });

  const result = await stationRequestCollection.updateOne(
    { _id: requestId, status: "PENDING" },
    {
      $set: {
        status: "APPROVED",
        reviewedBy: adminId,
        reviewedAt: now,
        updatedAt: now,
      },
    },
  );

  if (result.modifiedCount === 0) {
    throw new Error("Station request approval could not be completed.");
  }

  const updatedRequest = await stationRequestCollection.findOne({
    _id: requestId,
  });

  if (!updatedRequest) return { status: "not-found" };

  return { status: "success", request: updatedRequest };
};


const createStationRequest = async (
    body: unknown,
    operatorId: string,
): Promise<CreateStationRequestResult> => {
    const validation = validateRequestInput(body);

    if (validation.status !== "valid") return validation;

    const { name, code, division } = validation.value;

    const existingStation = await stationCollection.findOne({
        $or: [
            { name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } },
            { code: { $regex: `^${code}$`, $options: "i" } },
        ],
    });

    if (existingStation) {
        if (normalize(existingStation.name) === normalize(name)) {
            return { status: "duplicate-name" };
        }

        return { status: "duplicate-code" };
    }

    const existingRequest = await stationRequestCollection.findOne({
        status: "PENDING",
        $or: [
            { name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } },
            { code: { $regex: `^${code}$`, $options: "i" } },
        ],
    });

    if (existingRequest) {
        if (normalize(existingRequest.name) === normalize(name)) {
            return { status: "duplicate-name" };
        }

        return { status: "duplicate-code" };
    }

    const now = new Date().toISOString();

    const request: StationRequest = {
        _id: new ObjectId(),
        name,
        code,
        division,
        requestedBy: operatorId,
        status: "PENDING",
        createdAt: now,
        updatedAt: now,
    };

    const result = await stationRequestCollection.insertOne(request);

    if (!result.acknowledged) {
        throw new Error("Station request creation was not acknowledged.");
    }

    return { status: "success", request };
};


const rejectStationRequest = async (
  id: string,
  adminId: string,
): Promise<ReviewStationRequestResult> => {
  if (!/^[a-f\d]{24}$/i.test(id) || !ObjectId.isValid(id)) {
    return { status: "invalid-id" };
  }

  const requestId = new ObjectId(id);

  const now = new Date().toISOString();

  const result = await stationRequestCollection.updateOne(
    {
      _id: requestId,
      status: "PENDING",
    },
    {
      $set: {
        status: "REJECTED",
        reviewedBy: adminId,
        reviewedAt: now,
        updatedAt: now,
      },
    },
  );

  if (result.matchedCount === 0) {
    const existingRequest = await stationRequestCollection.findOne({
      _id: requestId,
    });

    if (!existingRequest) return { status: "not-found" };

    return { status: "already-reviewed" };
  }

  const updatedRequest = await stationRequestCollection.findOne({
    _id: requestId,
  });

  if (!updatedRequest) return { status: "not-found" };

  return {
    status: "success",
    request: updatedRequest,
  };
};


export default {
    createStationRequest,
    loadStationRequestsPage,
    approveStationRequest,
    rejectStationRequest,
    
};
