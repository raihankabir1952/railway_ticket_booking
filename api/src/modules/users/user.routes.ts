import { fromNodeHeaders } from "better-auth/node";
import { type NextFunction, type Request, type Response, Router } from "express";
import { auth } from "../../lib/auth.ts";
import userController from "./user.controller.ts";

export const userRouter = Router();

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
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  if (session.user.role !== "ADMIN") {
    res.status(403).json({ error: "Admin access required" });
    return;
  }

  res.locals.adminUserId = session.user.id;
  next();
};

const requireSessionUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  res.set("Cache-Control", "no-store");

  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });

  if (!session?.user?.id) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  res.locals.sessionUserId = session.user.id;
  next();
};

// Self-service profile: the identity always comes from the session, never
// from the request body.
userRouter.patch("/me", requireSessionUser, userController.updateMyProfile);

userRouter.get("/", requireAdmin, userController.getAllUsers);
userRouter.patch("/:id/role", requireAdmin, userController.changeUserRole);
