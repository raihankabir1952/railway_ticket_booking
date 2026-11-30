import { Router } from "express";
import { trainRouter } from "../modules/train/train.routes.ts";
import { paymentRoutes } from "../modules/payment/payment.routes.ts";
import { availabilityRouter } from "../modules/availability/availability.route.ts";


const router = Router();

router.use('/trains', trainRouter)
router.use('/payments', paymentRoutes)
router.use('/availability', availabilityRouter)

export default router;