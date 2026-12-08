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
    status: train.status,
    remainingSeats: train.capacity - train.confirmedCount,
    offDays: train.offDays ?? [],
    createdAt: train.createdAt,
    updatedAt: train.updatedAt,
  };
}

function toOperatorTrainDetails(train: Train) {
  return {
    ...toTrainDetail(train),
    timezone: train.timezone,
    confirmedCount: train.confirmedCount,
  };
}

const getAllTrains = async (req: Request, res: Response) => {
  const trains = await trainServices.loadAllTrains();
  res.send({ data: trains });
};

function queryValue(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const parsedDate = new Date(Date.UTC(year, month - 1, day));
  return (
    parsedDate.getUTCFullYear() === year &&
    parsedDate.getUTCMonth() === month - 1 &&
    parsedDate.getUTCDate() === day
  );
}

const searchTrains = async (req: Request, res: Response) => {
  const from = queryValue(req.query.from);
  const to = queryValue(req.query.to);
  const date = queryValue(req.query.date);

  if (from === null || to === null) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "from and to must each be a single station name or code.",
      },
    });
    return;
  }

  if (date === null || !isCalendarDate(date)) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "A valid journey date (YYYY-MM-DD) is required.",
      },
    });
    return;
  }

  try {
    const result = await trainServices.loadSearchTrains(
      from,
      to,
      date,
    ); if (result.status === "invalid-input") {
      res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: result.message,
        },
      });
      return;
    }

    if (result.status === "station-not-found") {
      res.status(400).json({
        error: {
          code: "INVALID_STATION",
          message: `The selected ${result.field} station is not available on an active train route.`,
        },
      });
      return;
    }

    res.status(200).json({ data: result.trains });
  } catch (error: unknown) {
    console.error("Failed to search trains:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
      },
    });
  }
};

const getSearchStations = async (_req: Request, res: Response) => {
  res.set("Cache-Control", "no-store");

  try {
    const stations = await trainServices.loadSearchStations();
    res.status(200).json({ data: stations });
  } catch (error: unknown) {
    console.error("Failed to load train search stations:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
      },
    });
  }
};

const getMyTrains = async (_req: Request, res: Response) => {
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

  if (creator.role !== "OPERATOR") {
    res.status(403).json({
      error: {
        code: "FORBIDDEN",
        message: "Operator access required.",
      },
    });
    return;
  }

  const trains = await trainServices.loadMyTrains(creator.id);
  res.json({
    message: "My trains retrieved successfully",
    data: trains.map((train) => ({
      ...toTrainDetail(train),
      operatorId: train.operatorId,
    })),
  });
};

const getTrainDetails = async (req: Request, res: Response) => {
  try {
    const trainId = Array.isArray(req.params.id)
      ? (req.params.id[0] ?? "")
      : req.params.id;
    const result = await trainServices.loadPublicTrainDetails(trainId);

    if (result.status === "invalid-id") {
      res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Train id must be a valid MongoDB ObjectId.",
        },
      });
      return;
    }
    if (result.status === "not-found") {
      res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Train not found.",
        },
      });
      return;
    }

    res.status(200).json({
      data: {
        ...toTrainDetail(result.train),
        status: result.train.status,
        route: result.route,
      },
    });
  } catch (error: unknown) {
    console.error("Failed to load public train details:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
      },
    });
  }
};

const getMyTrainDetails = async (req: Request, res: Response) => {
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

  if (creator.role !== "OPERATOR") {
    res.status(403).json({
      error: {
        code: "FORBIDDEN",
        message: "Operator access required.",
      },
    });
    return;
  }

  try {
    const trainId = Array.isArray(req.params.id)
      ? (req.params.id[0] ?? "")
      : req.params.id;
    const result = await trainServices.loadMyTrainDetails(
      trainId,
      creator.id,
    );

    if (result.status === "invalid-id") {
      res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Train id must be a valid MongoDB ObjectId.",
        },
      });
      return;
    }

    if (result.status === "not-found") {
      res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Train not found or not owned by this Operator.",
        },
      });
      return;
    }

    res.status(200).json({
      message: "Train details retrieved successfully",
      data: toOperatorTrainDetails(result.train),
    });
  } catch (error: unknown) {
    console.error("Failed to load Operator train details:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
      },
    });
  }
};

const deleteTrain = async (req: Request, res: Response) => {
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

  if (creator.role !== "OPERATOR") {
    res.status(403).json({
      error: {
        code: "FORBIDDEN",
        message: "Operator access required.",
      },
    });
    return;
  }

  try {
    const trainId = Array.isArray(req.params.id)
      ? (req.params.id[0] ?? "")
      : req.params.id;
    const result = await trainServices.deleteTrain(trainId, creator.id);

    if (result.status === "invalid-id") {
      res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Train id must be a valid MongoDB ObjectId.",
        },
      });
      return;
    }

    if (result.status === "not-found") {
      res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Train not found or not owned by this Operator.",
        },
      });
      return;
    }

    if (result.status === "dependency-conflict") {
      res.status(409).json({
        error: {
          code: "TRAIN_HAS_DEPENDENCIES",
          message:
            "This train has booking history and cannot be deleted. Deactivate it instead; deactivation is not currently available.",
        },
      });
      return;
    }

    res.status(200).json({ message: "Train deleted successfully" });
  } catch (error: unknown) {
    console.error("Failed to delete train:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
      },
    });
  }
};

const updateTrain = async (req: Request, res: Response) => {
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

  if (creator.role !== "OPERATOR") {
    res.status(403).json({
      error: {
        code: "FORBIDDEN",
        message: "Operator access required.",
      },
    });
    return;
  }

  try {
    const result = await trainServices.updateTrain(
      Array.isArray(req.params.id) ? (req.params.id[0] ?? "") : req.params.id,
      creator.id,
      req.body,
    );

    if (result.status === "invalid-id") {
      res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Train id must be a valid MongoDB ObjectId.",
        },
      });
      return;
    }

    if (result.status === "invalid-input") {
      res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: result.message,
        },
      });
      return;
    }

    if (result.status === "not-found") {
      res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Train not found or not owned by this Operator.",
        },
      });
      return;
    }

    if (result.status === "duplicate-number") {
      res.status(409).json({
        error: {
          code: "DUPLICATE_TRAIN_NUMBER",
          message: "A train with this number already exists.",
        },
      });
      return;
    }

    if (result.status === "capacity-conflict") {
      res.status(409).json({
        error: {
          code: "CAPACITY_CONFLICT",
          message: "Capacity cannot be lower than confirmedCount.",
        },
      });
      return;
    }

    if (result.status === "booking-conflict") {
      res.status(409).json({
        error: {
          code: "BOOKING_CONFLICT",
          message: "Route or fare cannot be changed after bookings exist.",
        },
      });
      return;
    }

    res.status(200).json({
      message: "Train updated successfully",
      data: toTrainDetail(result.train),
    });
  } catch (error: unknown) {
    console.error("Failed to update train:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
      },
    });
  }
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
  getSearchStations,
  searchTrains,
  getTrainDetails,
  getMyTrains,
  getMyTrainDetails,
  deleteTrain,
  updateTrain,
  createTrain,
};
