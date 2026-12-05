
import { Router } from "express";
import bookingController from "./booking.controller.ts";

export const bookingRoutes = Router();

bookingRoutes.post("/", bookingController.createBooking);
