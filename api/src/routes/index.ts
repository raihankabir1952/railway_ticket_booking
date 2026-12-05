import { Router } from "express";
import { trainRouter } from "../modules/train/train.routes.ts";
import { paymentRoutes } from "../modules/payment/payment.routes.ts";
import { availabilityRouter } from "../modules/availability/availability.route.ts";
import { stationRouter } from "../modules/station/station.route.ts";
import { userRouter } from "../modules/users/user.routes.ts";
import { bookingRoutes } from "../modules/booking/booking.routes.ts";

const router = Router();

router.use('/trains', trainRouter)
router.use('/payments', paymentRoutes)
router.use('/availability', availabilityRouter)
router.use('/stations', stationRouter)
router.use('/users', userRouter)
router.use('/bookings', bookingRoutes)
export default router;