
import type { Request, Response } from "express";
import availabilityService from "./availability.service.ts";

const getAvailability = async (req: Request, res: Response) => {
  try {
    const { trainId, fromStation, toStation, journeyDate } = req.query;

    if (
      typeof trainId !== "string" ||
      typeof fromStation !== "string" ||
      typeof toStation !== "string" ||
      typeof journeyDate !== "string"
    ) {
      return res.status(400).json({
        message: "Missing or invalid query parameters.",
      });
    }

    const result = await availabilityService.getAvailability({
      trainId,
      fromStation,
      toStation,
      journeyDate,
    });

    switch (result.status) {
      case "invalid-input":
        return res.status(400).json({
          message: "Invalid availability request.",
        });

      case "train-not-found":
        return res.status(404).json({
          message: "Train not found or inactive.",
        });

      case "station-not-found":
        return res.status(404).json({
          message: "Station not found or inactive.",
        });

      case "invalid-route":
        return res.status(400).json({
          message: "Invalid train route.",
        });

      case "success":
        return res.status(200).json(result);
    }
  } catch (error) {
    console.error("Get availability error:", error);

    return res.status(500).json({
      message: "Failed to get seat availability.",
    });
  }
};

export default {
  getAvailability,
};
