import { ObjectId } from "mongodb";
import { trainCollection, type Train } from "./train.model.ts";

export interface TrainCreator {
  id: string;
  role: "OPERATOR" | "ADMIN";
}

interface CreateTrainInput {
  name: string;
  number: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  capacity: number;
  fare: {
    amountMinor: number;
    currency: "BDT";
  };
}

export type CreateTrainResult =
  | { status: "success"; train: Train }
  | { status: "invalid-input"; message: string };

type ValidationResult =
  | { status: "valid"; value: CreateTrainInput }
  | { status: "invalid-input"; message: string };

const createTrainFields = new Set([
  "name",
  "number",
  "origin",
  "destination",
  "departureTime",
  "arrivalTime",
  "capacity",
  "fare",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const trimmedValue = value.trim();
  return trimmedValue.length > 0 ? trimmedValue : null;
}

function validateCreateTrainInput(body: unknown): ValidationResult {
  if (!isRecord(body)) {
    return { status: "invalid-input", message: "Request body must be an object." };
  }

  if ("confirmedCount" in body) {
    return {
      status: "invalid-input",
      message: "confirmedCount is a server-owned field.",
    };
  }

  const unexpectedField = Object.keys(body).find(
    (field) => !createTrainFields.has(field),
  );
  if (unexpectedField) {
    return {
      status: "invalid-input",
      message: `Field '${unexpectedField}' is not allowed.`,
    };
  }

  const name = nonEmptyString(body.name);
  if (name === null) {
    return {
      status: "invalid-input",
      message: "name is required and must be a non-empty string.",
    };
  }

  const number = nonEmptyString(body.number);
  if (number === null) {
    return {
      status: "invalid-input",
      message: "number is required and must be a non-empty string.",
    };
  }

  const origin = nonEmptyString(body.origin);
  if (origin === null) {
    return {
      status: "invalid-input",
      message: "origin is required and must be a non-empty string.",
    };
  }

  const destination = nonEmptyString(body.destination);
  if (destination === null) {
    return {
      status: "invalid-input",
      message: "destination is required and must be a non-empty string.",
    };
  }

  const departureTime = nonEmptyString(body.departureTime);
  if (departureTime === null) {
    return {
      status: "invalid-input",
      message: "departureTime is required and must be a non-empty string.",
    };
  }

  const arrivalTime = nonEmptyString(body.arrivalTime);
  if (arrivalTime === null) {
    return {
      status: "invalid-input",
      message: "arrivalTime is required and must be a non-empty string.",
    };
  }

  if (
    typeof body.capacity !== "number" ||
    !Number.isSafeInteger(body.capacity) ||
    body.capacity <= 0
  ) {
    return {
      status: "invalid-input",
      message: "capacity must be a positive integer.",
    };
  }

  if (!isRecord(body.fare)) {
    return {
      status: "invalid-input",
      message: "fare must include amountMinor and currency.",
    };
  }

  const unexpectedFareField = Object.keys(body.fare).find(
    (field) => field !== "amountMinor" && field !== "currency",
  );
  if (unexpectedFareField) {
    return {
      status: "invalid-input",
      message: `Fare field '${unexpectedFareField}' is not allowed.`,
    };
  }

  if (
    typeof body.fare.amountMinor !== "number" ||
    !Number.isSafeInteger(body.fare.amountMinor) ||
    body.fare.amountMinor <= 0
  ) {
    return {
      status: "invalid-input",
      message: "fare.amountMinor must be a positive integer.",
    };
  }

  if (body.fare.currency !== "BDT") {
    return {
      status: "invalid-input",
      message: "fare.currency must be BDT.",
    };
  }

  return {
    status: "valid",
    value: {
      name,
      number,
      origin,
      destination,
      departureTime,
      arrivalTime,
      capacity: body.capacity,
      fare: {
        amountMinor: body.fare.amountMinor,
        currency: "BDT",
      },
    },
  };
}

const loadAllTrains = async (): Promise<Train[]> => {
  const cursor = trainCollection.find();
  return cursor.toArray();
};

const createTrain = async (
  body: unknown,
  creator: TrainCreator,
): Promise<CreateTrainResult> => {
  const validation = validateCreateTrainInput(body);

  if (validation.status !== "valid") {
    return validation;
  }

  const now = new Date().toISOString();
  const train: Train = {
    _id: new ObjectId().toHexString(),
    ...validation.value,
    timezone: "Asia/Dhaka",
    ...(creator.role === "OPERATOR" ? { operatorId: creator.id } : {}),
    capacity: validation.value.capacity,
    confirmedCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  const result = await trainCollection.insertOne(train);
  if (!result.acknowledged) {
    throw new Error("Train creation was not acknowledged by MongoDB.");
  }

  return { status: "success", train };
};

export default {
  loadAllTrains,
  createTrain,
};
