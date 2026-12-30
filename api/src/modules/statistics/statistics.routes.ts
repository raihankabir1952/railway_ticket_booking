
import { Router } from "express";
import { type Request, type Response } from "express";
import { type RequestHandler } from "express";
import { getStatistics } from "./statistics.service.ts";

const router = Router();

router.get("/", async (req: Request, res: Response) => {
  try {
    const stats = await getStatistics();
    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    console.error("Statistics endpoint error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch statistics.",
    });
  }
});

export default router;
