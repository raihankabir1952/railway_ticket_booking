import { ObjectId, type Filter } from "mongodb";
import { bookingCollection } from "../booking/booking.model.ts";
import { trainCollection, type Train } from "./train.model.ts";

export interface TrainCreator {
  id: string;
  role: "OPERATOR" | "ADMIN";
}

export type OperatorTrain = Train & { operatorId: string };

type EditableTrainFields = Pick<
  Train,
  | "name"
  | "number"
  | "origin"
  | "destination"
  | "departureTime"
  | "arrivalTime"
  | "capacity"
  | "fare"
>;

type TrainUpdateInput = Partial<EditableTrainFields>;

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

export type UpdateTrainResult =
  | { status: "success"; train: Train }
  | { status: "invalid-id" }
  | { status: "not-found" }
  | { status: "invalid-input"; message: string }
  | { status: "duplicate-number" }
  | { status: "capacity-conflict" }
  | { status: "booking-conflict" };

export type MyTrainDetailsResult =
  | { status: "success"; train: Train }
  | { status: "invalid-id" }
  | { status: "not-found" };

export type DeleteTrainResult =
  | { status: "deleted" }
  | { status: "invalid-id" }
  | { status: "not-found" }
  | { status: "dependency-conflict" };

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

const editableTrainFields = new Set([
  "name",
  "number",
  "origin",
  "destination",
  "departureTime",
  "arrivalTime",
  "capacity",
  "fare",
]);

const protectedTrainFields = new Set([
  "_id",
  "operatorId",
  "confirmedCount",
  "createdAt",
  "updatedAt",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const trimmedValue = value.trim();
  return trimmedValue.length > 0 ? trimmedValue : null;
}

function validateTrainUpdateInput(
  body: unknown,
):
  | { status: "valid"; value: TrainUpdateInput }
  | { status: "invalid-input"; message: string } {
  if (!isRecord(body)) {
    return { status: "invalid-input", message: "Request body must be an object." };
  }

  const protectedField = Object.keys(body).find((field) =>
    protectedTrainFields.has(field),
  );
  if (protectedField) {
    return {
      status: "invalid-input",
      message: `Field '${protectedField}' cannot be changed.`,
    };
  }

  const unexpectedField = Object.keys(body).find(
    (field) => !editableTrainFields.has(field),
  );
  if (unexpectedField) {
    return {
      status: "invalid-input",
      message: `Field '${unexpectedField}' is not allowed.`,
    };
  }

  if (Object.keys(body).length === 0) {
    return {
      status: "invalid-input",
      message: "At least one editable field is required.",
    };
  }

  const updates: TrainUpdateInput = {};

  for (const field of [
    "name",
    "number",
    "origin",
    "destination",
    "departureTime",
    "arrivalTime",
  ] as const) {
    if (field in body) {
      const value = nonEmptyString(body[field]);
      if (value === null) {
        return {
          status: "invalid-input",
          message: `${field} must be a non-empty string.`,
        };
      }
      updates[field] = value;
    }
  }

  if ("capacity" in body) {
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
    updates.capacity = body.capacity;
  }

  if ("fare" in body) {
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

    updates.fare = {
      amountMinor: body.fare.amountMinor,
      currency: "BDT",
    };
  }

  return { status: "valid", value: updates };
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

const loadMyTrains = async (
  operatorId: string,
): Promise<OperatorTrain[]> => {
  const cursor = trainCollection
    .find({ operatorId })
    .sort({ createdAt: -1 });
  const trains = await cursor.toArray();

  return trains.filter(
    (train): train is OperatorTrain => train.operatorId === operatorId,
  );
};

const loadMyTrainDetails = async (
  id: string,
  operatorId: string,
): Promise<MyTrainDetailsResult> => {
  if (!/^[a-f\d]{24}$/i.test(id) || !ObjectId.isValid(id)) {
    return { status: "invalid-id" };
  }

  const train = await trainCollection.findOne({
    _id: id.toLowerCase(),
    operatorId,
  });
  if (!train) {
    return { status: "not-found" };
  }

  return { status: "success", train };
};

const deleteTrain = async (
  id: string,
  operatorId: string,
): Promise<DeleteTrainResult> => {
  if (!/^[a-f\d]{24}$/i.test(id) || !ObjectId.isValid(id)) {
    return { status: "invalid-id" };
  }

  const trainId = id.toLowerCase();
  const ownedTrain = await trainCollection.findOne(
    { _id: trainId, operatorId },
    { projection: { _id: 1 } },
  );
  if (!ownedTrain) {
    return { status: "not-found" };
  }

  const existingBooking = await bookingCollection.findOne(
    {
      trainId: {
        $in: [trainId, new ObjectId(trainId)],
      },
    },
    { projection: { _id: 1 } },
  );
  if (existingBooking) {
    return { status: "dependency-conflict" };
  }

  // Schedule times are embedded in trains; there is no separate schedules collection.
  const result = await trainCollection.deleteOne({
    _id: trainId,
    operatorId,
  });
  if (!result.acknowledged) {
    throw new Error("Train deletion was not acknowledged by MongoDB.");
  }
  if (result.deletedCount === 0) {
    return { status: "not-found" };
  }

  return { status: "deleted" };
};

const updateTrain = async (
  id: string,
  operatorId: string,
  body: unknown,
): Promise<UpdateTrainResult> => {
  if (!/^[a-f\d]{24}$/i.test(id) || !ObjectId.isValid(id)) {
    return { status: "invalid-id" };
  }

  const trainId = id.toLowerCase();
  const validation = validateTrainUpdateInput(body);
  if (validation.status !== "valid") {
    return validation;
  }

  const existingTrain = await trainCollection.findOne({
    _id: trainId,
    operatorId,
  });
  if (!existingTrain) {
    return { status: "not-found" };
  }

  const updates = validation.value;

  if (updates.number !== undefined && updates.number !== existingTrain.number) {
    const trainWithNumber = await trainCollection.findOne({
      number: updates.number,
      _id: { $ne: trainId },
    });
    if (trainWithNumber) {
      return { status: "duplicate-number" };
    }
  }

  if (
    updates.capacity !== undefined &&
    updates.capacity < existingTrain.confirmedCount
  ) {
    return { status: "capacity-conflict" };
  }

  const routeChanged =
    (updates.origin !== undefined &&
      updates.origin !== existingTrain.origin) ||
    (updates.destination !== undefined &&
      updates.destination !== existingTrain.destination);
  const fareChanged =
    updates.fare !== undefined &&
    (updates.fare.amountMinor !== existingTrain.fare.amountMinor ||
      updates.fare.currency !== existingTrain.fare.currency);

  if (routeChanged || fareChanged) {
    const existingBooking = await bookingCollection.findOne(
      {
        trainId: {
          $in: [trainId, new ObjectId(trainId)],
        },
      },
      { projection: { _id: 1 } },
    );

    if (existingBooking) {
      return { status: "booking-conflict" };
    }
  }

  const updateFilter: Filter<Train> = {
    _id: trainId,
    operatorId,
  };
  if (updates.capacity !== undefined) {
    updateFilter.confirmedCount = { $lte: updates.capacity };
  }

  const updateResult = await trainCollection.updateOne(updateFilter, {
    $set: {
      ...updates,
      updatedAt: new Date().toISOString(),
    },
  });

  if (!updateResult.acknowledged) {
    throw new Error("Train update was not acknowledged by MongoDB.");
  }

  if (updateResult.matchedCount === 0) {
    const currentTrain = await trainCollection.findOne({
      _id: trainId,
      operatorId,
    });
    if (!currentTrain) {
      return { status: "not-found" };
    }
    if (
      updates.capacity !== undefined &&
      updates.capacity < currentTrain.confirmedCount
    ) {
      return { status: "capacity-conflict" };
    }
    throw new Error("Train update did not match the owned train.");
  }

  const updatedTrain = await trainCollection.findOne({
    _id: trainId,
    operatorId,
  });
  if (!updatedTrain) {
    return { status: "not-found" };
  }

  return { status: "success", train: updatedTrain };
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
  loadMyTrains,
  loadMyTrainDetails,
  deleteTrain,
  updateTrain,
  createTrain,
};
