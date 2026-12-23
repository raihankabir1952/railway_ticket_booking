import { fromNodeHeaders } from "better-auth/node";
import { type NextFunction, type Request, type Response, Router } from "express";
import { auth } from "../../lib/auth.ts";
import coachInventoryController from "../availability/coach-inventory.controller.ts";
import trainController from "./train.controller.ts";

export const trainRouter = Router();

export const requireTrainStaff = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  res.set("Cache-Control", "no-store");

  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  try {
    session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });
  } catch (error: unknown) {
    console.error("Failed to validate train creator session:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
      },
    });
    return;
  }

  if (!session) {
    res.status(401).json({
      error: {
        code: "UNAUTHENTICATED",
        message: "Authentication required.",
      },
    });
    return;
  }

  const role = session.user.role;
  if (role !== "OPERATOR" && role !== "ADMIN") {
    res.status(403).json({
      error: {
        code: "FORBIDDEN",
        message: "Operator or Admin access required.",
      },
    });
    return;
  }

  res.locals.trainCreator = {
    id: session.user.id,
    role,
  };
  next();
};

export const requireTrainSearchSession = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  res.set("Cache-Control", "no-store");

  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  try {
    session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });
  } catch (error: unknown) {
    console.error("Failed to validate train search session:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
      },
    });
    return;
  }

  if (!session) {
    res.status(401).json({
      error: {
        code: "UNAUTHENTICATED",
        message: "Authentication required to search trains.",
      },
    });
    return;
  }

  next();
};

trainRouter.get("/search/stations", trainController.getSearchStations);
trainRouter.get("/search", requireTrainSearchSession, trainController.searchTrains);
trainRouter.get("/my-trains", requireTrainStaff, trainController.getMyTrains);
trainRouter.get(
  "/my-trains/:id/inventory",
  requireTrainStaff,
  coachInventoryController.getTrainInventory,
);
trainRouter.put(
  "/my-trains/:id/inventory/:journeyDate",
  requireTrainStaff,
  coachInventoryController.updateDateInventory,
);
trainRouter.get(
  "/my-trains/:id",
  requireTrainStaff,
  trainController.getMyTrainDetails,
);
trainRouter.get("/:id", trainController.getTrainDetails);
trainRouter.delete("/:id", requireTrainStaff, trainController.deleteTrain);
trainRouter.patch("/:id", requireTrainStaff, trainController.updateTrain);
trainRouter.get("/", trainController.getAllTrains);
trainRouter.post("/", requireTrainStaff, trainController.createTrain);
