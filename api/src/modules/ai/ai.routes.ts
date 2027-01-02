
import { type NextFunction, type Request, type Response, Router } from "express";
import {
  optionalAuthenticate,
  type AuthenticatedUser,
} from "../../middleware/auth.middleware.ts";
import { chatWithAi } from "./ai.controller.ts";

const router = Router();

const optionalAiAuth = (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  const user: AuthenticatedUser | undefined = res.locals.authUser;

  res.locals.aiUser = user
    ? { id: user.id, role: user.role }
    : { id: null, role: "GUEST" };

  next();
};

router.post("/chat", optionalAuthenticate, optionalAiAuth, chatWithAi);

export default router;
