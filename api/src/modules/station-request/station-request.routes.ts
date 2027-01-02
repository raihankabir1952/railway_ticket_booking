
import {
  type NextFunction,
  type Request,
  type Response,
  Router,
} from "express";
import {
  authenticate,
  requireRole,
  type AuthenticatedUser,
} from "../../middleware/auth.middleware.ts";
import stationRequestController from "./station-request.controller.ts";

export const stationRequestRouter = Router();

const setOperatorUserId = (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  const user: AuthenticatedUser = res.locals.authUser;
  res.locals.operatorUserId = user.id;
  next();
};

const setAdminUserId = (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  const user: AuthenticatedUser = res.locals.authUser;
  res.locals.adminUserId = user.id;
  next();
};

const requireOperator = [
  authenticate,
  requireRole("OPERATOR"),
  setOperatorUserId,
];

const requireAdmin = [
  authenticate,
  requireRole("ADMIN"),
  setAdminUserId,
];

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
