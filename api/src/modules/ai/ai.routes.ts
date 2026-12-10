
import { fromNodeHeaders } from "better-auth/node";
import { type Request, type Response, Router } from "express";
import { auth } from "../../lib/auth.ts";
import { chatWithAi } from "./ai.controller.ts";

const router = Router();

const optionalAiAuth = async (
  req: Request,
  res: Response,
  next: () => void,
) => {
  res.set("Cache-Control", "no-store");

  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session) {
      res.locals.aiUser = {
        id: null,
        role: "GUEST",
      };
      next();
      return;
    }

    const role = session.user.role;

    if (
      role !== "PASSENGER" &&
      role !== "OPERATOR" &&
      role !== "ADMIN"
    ) {
      res.status(403).json({
        success: false,
        message: "Invalid user role.",
      });
      return;
    }

    res.locals.aiUser = {
      id: session.user.id,
      role,
    };

    next();
  } catch (error) {
    console.error("AI authentication error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to verify user session.",
    });
  }
};

router.post("/chat", optionalAiAuth, chatWithAi);

export default router;
