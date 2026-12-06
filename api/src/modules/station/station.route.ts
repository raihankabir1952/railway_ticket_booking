
import { fromNodeHeaders } from "better-auth/node";
import { type NextFunction, type Request, type Response, Router } from "express";
import { auth } from "../../lib/auth.ts";
import stationController from "./station.controller.ts";

export const stationRouter = Router();

const requireAdmin = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  res.set("Cache-Control", "no-store");

  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });

  if (!session) {
    return res.status(401).json({
      message: "Authentication required.",
    });
  }

  if (session.user.role !== "ADMIN") {
    return res.status(403).json({
      message: "Admin access required.",
    });
  }

  res.locals.adminUserId = session.user.id;
  next();
};

// Public routes
stationRouter.get("/", stationController.getAllStations);

// Admin-only routes
stationRouter.get("/admin", requireAdmin, stationController.getAllStationsForAdmin);
stationRouter.post("/", requireAdmin, stationController.createStation);
stationRouter.patch("/:id", requireAdmin, stationController.updateStation);
stationRouter.patch("/:id/status", requireAdmin, stationController.updateStationStatus);
