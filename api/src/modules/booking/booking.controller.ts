
import type { Request, Response } from "express";
import bookingService from "./booking.service.ts";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../../lib/auth.ts";

const createBooking = async (req: Request, res: Response) => {
    try {

        const session = await auth.api.getSession({
            headers: fromNodeHeaders(req.headers),
        });

        if (!session?.user?.id) {
            return res.status(401).send({
                message: "Please login to book a ticket.",
            });
        }

        if (session.user.role !== "PASSENGER") {
            return res.status(403).send({
                message: "Only passengers can book tickets.",
            });
        }


        const result = await bookingService.createBooking({
            passengerId: session.user.id,
            trainId: req.body.trainId,
            fromStation: req.body.fromStation,
            toStation: req.body.toStation,
            journeyDate: req.body.journeyDate,
            quantity: req.body.quantity,
        });

        switch (result.status) {
            case "success":
                return res.status(201).send({
                    message: "Seats reserved for 10 minutes. Complete payment to confirm.",
                    data: result.booking,
                });

            case "invalid-input":
                return res.status(400).send({
                    message: result.message,
                });

            case "train-not-found":
                return res.status(404).send({
                    message: "Train not found or inactive.",
                });

            case "station-not-found":
                return res.status(404).send({
                    message: "Station not found or inactive.",
                });

            case "invalid-route":
                return res.status(400).send({
                    message: "Invalid train route or station selection.",
                });

            case "not-enough-seats":
                return res.status(409).send({
                    message: "Not enough seats available for this journey.",
                });
        }
    } catch (error) {
        console.error("Create booking error:", error);

        return res.status(500).send({
            message: "Failed to create booking.",
        });
    }
};

export default {
    createBooking,
};
