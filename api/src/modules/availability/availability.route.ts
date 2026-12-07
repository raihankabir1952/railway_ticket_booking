
import express from "express";
import availabilityController from "./availability.controller.ts";

export const availabilityRouter = express.Router();

availabilityRouter.get("/", availabilityController.getAvailability);
