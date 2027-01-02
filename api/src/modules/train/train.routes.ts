import { type NextFunction, type Request, type Response, Router } from "express";
import {
  authenticate,
  requireRole,
  type AuthenticatedUser,
} from "../../middleware/auth.middleware.ts";
import coachInventoryController from "../availability/coach-inventory.controller.ts";
import trainController from "./train.controller.ts";

export const trainRouter = Router();

const setTrainCreator = (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  const user: AuthenticatedUser = res.locals.authUser;
  res.locals.trainCreator = {
    id: user.id,
    role: user.role,
  };
  next();
};

export const requireTrainStaff = [
  authenticate,
  requireRole("OPERATOR", "ADMIN"),
  setTrainCreator,
];

export const requireTrainSearchSession = [authenticate];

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
