
import type { Request, Response } from "express";
import { generateAiReply } from "./ai.service.ts";

const chatWithAi = async (req: Request, res: Response) => {
  try {
    const { message } = req.body;

    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid message.",
      });
    }

    const reply = await generateAiReply(message.trim());

    return res.status(200).json({
      success: true,
      data: {
        reply,
      },
    });
  } catch (error) {
    console.error("AI Chat Error:", error);

    return res.status(500).json({
      success: false,
      message: "AI assistant is currently unavailable. Please try again.",
    });
  }
};

export { chatWithAi };
