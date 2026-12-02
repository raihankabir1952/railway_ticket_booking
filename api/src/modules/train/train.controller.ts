import type { Request, Response } from "express";
import trainServices, { type TrainCreator } from "./train.service.ts";
import type { Train } from "./train.model.ts";

function isTrainCreator(value: unknown): value is TrainCreator {
  if (typeof value !== "object" || value === null) return false;

  const creator = value as Record<string, unknown>;
  return (
    typeof creator.id === "string" &&
    (creator.role === "OPERATOR" || creator.role === "ADMIN")
  );
}

function toTrainDetail(train: Train) {
  return {
    id: train._id,
    name: train.name,
    number: train.number,
    origin: train.origin,
    destination: train.destination,
    departureTime: train.departureTime,
    arrivalTime: train.arrivalTime,
    fare: train.fare,
    capacity: train.capacity,
    remainingSeats: train.capacity - train.confirmedCount,
    createdAt: train.createdAt,
    updatedAt: train.updatedAt,
  };
}

const getAllTrains = async (req: Request, res: Response) => {
  const trains = await trainServices.loadAllTrains();
  res.send({ data: trains });
};

const createTrain = async (req: Request, res: Response) => {
  const creator: unknown = res.locals.trainCreator;

  if (!isTrainCreator(creator)) {
    res.status(401).json({
      error: {
        code: "UNAUTHENTICATED",
        message: "Authentication required.",
      },
    });
    return;
  }

  try {
    const result = await trainServices.createTrain(req.body, creator);

    if (result.status === "invalid-input") {
      res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: result.message,
        },
      });
      return;
    }

    res.status(201).json(toTrainDetail(result.train));
  } catch (error: unknown) {
    console.error("Failed to create train:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
      },
    });
  }
};

export default {
  getAllTrains,
  createTrain,
};
