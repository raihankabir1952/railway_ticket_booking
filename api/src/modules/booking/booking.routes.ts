import { Router } from "express";
import {
  authenticate,
  requireRole,
} from "../../middleware/auth.middleware.ts";
import bookingController from "./booking.controller.ts";

export const bookingRoutes = Router();

bookingRoutes.get(
  "/operator/count",
  authenticate,
  requireRole("OPERATOR"),
  bookingController.getOperatorBookingCount,
);

bookingRoutes.get(
  "/operator",
  authenticate,
  requireRole("OPERATOR"),
  bookingController.getOperatorBookings,
);

bookingRoutes.get(
  "/admin/history",
  authenticate,
  requireRole("ADMIN"),
  bookingController.getAdminBookings,
);

bookingRoutes.get(
  "/my-bookings",
  authenticate,
  requireRole("PASSENGER"),
  bookingController.getMyBookings,
);

bookingRoutes.get(
  "/:bookingId/ticket",
  authenticate,
  requireRole("PASSENGER"),
  bookingController.downloadTicket,
);

bookingRoutes.post(
  "/",
  authenticate,
  requireRole("PASSENGER"),
  bookingController.createBooking,
);