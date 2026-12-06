
import { fromNodeHeaders } from "better-auth/node";
import {
  type NextFunction,
  type Request,
  type Response,
  Router,
} from "express";
import { auth } from "../../lib/auth.ts";
import stationRequestController from "./station-request.controller.ts";

export const stationRequestRouter = Router();

const requireOperator = async (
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

  if (session.user.role !== "OPERATOR") {
    return res.status(403).json({
      message: "Operator access required.",
    });
  }

  res.locals.operatorUserId = session.user.id;
  next();
};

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

// Operator routes
stationRequestRouter.post(
  "/",
  requireOperator,
  stationRequestController.createStationRequest,
);

// Admin routes
stationRequestRouter.get(
  "/admin",
  requireAdmin,
  stationRequestController.getAllStationRequests,
);

stationRequestRouter.patch(
  "/:id/approve",
  requireAdmin,
  stationRequestController.approveStationRequest,
);

stationRequestRouter.patch(
  "/:id/reject",
  requireAdmin,
  stationRequestController.rejectStationRequest,
);
