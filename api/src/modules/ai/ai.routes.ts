
import { Router } from "express";
import { chatWithAi } from "./ai.controller.ts";

const router = Router();

router.post("/chat", chatWithAi);

export default router;
