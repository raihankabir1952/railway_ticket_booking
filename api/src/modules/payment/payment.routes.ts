import { Router } from "express";
import {
  authenticate,
  requireRole,
} from "../../middleware/auth.middleware.ts";
import paymentController from "./payment.controller.ts";

export const paymentRoutes = Router()
paymentRoutes.post(
  "/initiate",
  authenticate,
  requireRole("PASSENGER"),
  paymentController.startPayment,
);
paymentRoutes.post('/success', paymentController.successCallback);
paymentRoutes.post('/fail', paymentController.failCallback);
paymentRoutes.post('/cancel', paymentController.cancelCallback);
paymentRoutes.post('/ipn', paymentController.ipnCallback);
paymentRoutes.get(
  "/",
  authenticate,
  requireRole("ADMIN"),
  paymentController.getAllPayments,
);
paymentRoutes.get(
  "/my-payments",
  authenticate,
  requireRole("PASSENGER"),
  paymentController.getMyPayments,
);
paymentRoutes.get(
  "/operator/booking-summary",
  authenticate,
  requireRole("OPERATOR"),
  paymentController.getOperatorBookingSummary,
);
paymentRoutes.get(
  "/operator/dashboard-analytics",
  authenticate,
  requireRole("OPERATOR"),
  paymentController.getOperatorDashboardAnalytics,
);
paymentRoutes.get(
  "/admin/dashboard-analytics",
  authenticate,
  requireRole("ADMIN"),
  paymentController.getAdminDashboardAnalytics,
);