
import { type NextFunction, type Request, type Response, Router } from "express";
import {
  authenticate,
  requireRole,
  type AuthenticatedUser,
} from "../../middleware/auth.middleware.ts";
import stationController from "./station.controller.ts";

export const stationRouter = Router();

const setAdminUserId = (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  const user: AuthenticatedUser = res.locals.authUser;
  res.locals.adminUserId = user.id;
  next();
};

const requireAdmin = [
  authenticate,
  requireRole("ADMIN"),
  setAdminUserId,
];

// Public routes
stationRouter.get("/", stationController.getAllStations);

// Admin-only routes
stationRouter.get("/admin", requireAdmin, stationController.getAllStationsForAdmin);
stationRouter.post("/", requireAdmin, stationController.createStation);
stationRouter.patch("/:id", requireAdmin, stationController.updateStation);
stationRouter.patch("/:id/status", requireAdmin, stationController.updateStationStatus);
