import { Router } from "express";
import paymentController from "./payment.controller.ts";

export const paymentRoutes = Router()
paymentRoutes.get('/', paymentController.getAllPayments)
