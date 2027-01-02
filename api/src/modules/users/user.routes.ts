import { type NextFunction, type Request, type Response, Router } from "express";
import {
  authenticate,
  requireRole,
  type AuthenticatedUser,
} from "../../middleware/auth.middleware.ts";
import userController from "./user.controller.ts";

export const userRouter = Router();

const setAdminUserId = (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  const user: AuthenticatedUser = res.locals.authUser;
  res.locals.adminUserId = user.id;
  next();
};

const setSessionUserId = (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  const user: AuthenticatedUser = res.locals.authUser;
  res.locals.sessionUserId = user.id;
  next();
};

const requireAdmin = [
  authenticate,
  requireRole("ADMIN"),
  setAdminUserId,
];

const requireSessionUser = [authenticate, setSessionUserId];

// Self-service profile: the identity always comes from the session, never
// from the request body.
userRouter.patch("/me", requireSessionUser, userController.updateMyProfile);

userRouter.get("/", requireAdmin, userController.getAllUsers);
userRouter.patch("/:id/role", requireAdmin, userController.changeUserRole);
