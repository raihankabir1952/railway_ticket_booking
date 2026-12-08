import { Router } from "express";
import bookingController from "./booking.controller.ts";

export const bookingRoutes = Router();

bookingRoutes.get(
  "/operator/count",
  bookingController.getOperatorBookingCount,
);

bookingRoutes.get(
  "/operator",
  bookingController.getOperatorBookings,
);

bookingRoutes.get(
  "/my-bookings",
  bookingController.getMyBookings,
);

bookingRoutes.post("/", bookingController.createBooking);