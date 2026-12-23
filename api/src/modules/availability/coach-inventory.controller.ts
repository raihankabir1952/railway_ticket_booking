import type { Request, Response } from "express";
import coachInventoryService from "./coach-inventory.service.ts";

interface OperatorCreator {
  id: string;
  role: "OPERATOR" | "ADMIN";
}

function isOperatorCreator(value: unknown): value is OperatorCreator {
  if (typeof value !== "object" || value === null) return false;

  const creator = value as Record<string, unknown>;
  return (
    typeof creator.id === "string" &&
    (creator.role === "OPERATOR" || creator.role === "ADMIN")
  );
}

function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
) {
  res.status(status).json({
    error: {
      code,
      message,
    },
  });
}

function readOptionalQuery(
  value: unknown,
): { valid: true; value?: string } | { valid: false } {
  if (value === undefined) return { valid: true };
  if (typeof value !== "string") return { valid: false };

  const trimmed = value.trim();
  if (!trimmed) return { valid: false };
  return { valid: true, value: trimmed };
}

function readParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function requireOperator(req: Request, res: Response): OperatorCreator | null {
  const creator: unknown = res.locals.trainCreator;

  if (!isOperatorCreator(creator)) {
    sendError(res, 401, "UNAUTHENTICATED", "Authentication required.");
    return null;
  }

  if (creator.role !== "OPERATOR") {
    sendError(res, 403, "FORBIDDEN", "Operator access required.");
    return null;
  }

  return creator;
}

const getTrainInventory = async (req: Request, res: Response) => {
  const creator = requireOperator(req, res);
  if (!creator) return;

  const fromQuery = readOptionalQuery(req.query.from);
  const toQuery = readOptionalQuery(req.query.to);

  if (!fromQuery.valid || !toQuery.valid) {
    sendError(
      res,
      400,
      "VALIDATION_ERROR",
      "from and to must each be a single date in YYYY-MM-DD format.",
    );
    return;
  }

  try {
    const result = await coachInventoryService.getTrainInventory(
      readParam(req.params.id),
      creator.id,
      {
        ...(fromQuery.value !== undefined ? { from: fromQuery.value } : {}),
        ...(toQuery.value !== undefined ? { to: toQuery.value } : {}),
      },
    );

    switch (result.status) {
      case "invalid-id":
        sendError(
          res,
          400,
          "VALIDATION_ERROR",
          "Train id must be a valid MongoDB ObjectId.",
        );
        return;

      case "invalid-input":
        sendError(res, 400, "VALIDATION_ERROR", result.message);
        return;

      case "not-found":
        sendError(
          res,
          404,
          "NOT_FOUND",
          "Train not found or not owned by this Operator.",
        );
        return;

      case "success":
        res.status(200).json({
          message: "Train coach inventory retrieved successfully",
          data: {
            train: result.train,
            legacy: result.legacy,
            days: result.days,
          },
        });
        return;
    }
  } catch (error: unknown) {
    console.error("Failed to load train coach inventory:", error);
    sendError(
      res,
      500,
      "INTERNAL_ERROR",
      "An unexpected error occurred.",
    );
  }
};

const updateDateInventory = async (req: Request, res: Response) => {
  const creator = requireOperator(req, res);
  if (!creator) return;

  try {
    const result = await coachInventoryService.updateDateInventory(
      readParam(req.params.id),
      creator.id,
      readParam(req.params.journeyDate),
      req.body,
    );

    switch (result.status) {
      case "invalid-id":
        sendError(
          res,
          400,
          "VALIDATION_ERROR",
          "Train id must be a valid MongoDB ObjectId.",
        );
        return;

      case "invalid-input":
        sendError(res, 400, "VALIDATION_ERROR", result.message);
        return;

      case "not-found":
        sendError(
          res,
          404,
          "NOT_FOUND",
          "Train not found or not owned by this Operator.",
        );
        return;

      case "capacity-conflict":
        sendError(
          res,
          409,
          "CAPACITY_CONFLICT",
          `Total capacity for ${result.journeyDate} cannot be reduced below the ${result.requiredCapacity} confirmed or actively reserved seats.`,
        );
        return;

      case "success":
        res.status(200).json({
          message: "Coach inventory updated successfully",
          data: result.summary,
        });
        return;
    }
  } catch (error: unknown) {
    console.error("Failed to update train coach inventory:", error);
    sendError(
      res,
      500,
      "INTERNAL_ERROR",
      "An unexpected error occurred.",
    );
  }
};

export default {
  getTrainInventory,
  updateDateInventory,
};
