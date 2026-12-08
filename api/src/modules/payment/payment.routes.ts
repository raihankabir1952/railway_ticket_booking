import { Router } from "express";
import paymentController from "./payment.controller.ts";

export const paymentRoutes = Router()
paymentRoutes.post('/initiate', paymentController.startPayment);
paymentRoutes.post('/success', paymentController.successCallback);
paymentRoutes.post('/fail', paymentController.failCallback);
paymentRoutes.post('/cancel', paymentController.cancelCallback);
paymentRoutes.get('/', paymentController.getAllPayments);
paymentRoutes.get("/my-payments", paymentController.getMyPayments);
paymentRoutes.get(
  "/operator/booking-summary",
  paymentController.getOperatorBookingSummary,
);