import { Router } from "express";
import paymentController from "./payment.controller.ts";

export const paymentRoutes = Router()
paymentRoutes.post('/initiate', paymentController.startPayment)
paymentRoutes.post('/success', paymentController.successCallback)
paymentRoutes.get('/', paymentController.getAllPayments)
