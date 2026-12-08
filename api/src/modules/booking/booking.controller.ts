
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

const getOperatorBookingCount = async (
    req: Request,
    res: Response,
) => {
    try {
        const session = await auth.api.getSession({
            headers: fromNodeHeaders(req.headers),
        });

        if (!session?.user?.id) {
            return res.status(401).send({
                message: "Authentication required.",
            });
        }

        if (session.user.role !== "OPERATOR") {
            return res.status(403).send({
                message: "Operator access required.",
            });
        }

        const count = await bookingService.getOperatorBookingCount(
            session.user.id,
        );

        return res.status(200).send({
            message: "Operator booking count retrieved successfully.",
            data: {
                totalBookings: count,
            },
        });
    } catch (error) {
        console.error("Get operator booking count error:", error);

        return res.status(500).send({
            message: "Failed to retrieve booking count.",
        });
    }
};

const getOperatorBookings = async (
  req: Request,
  res: Response,
) => {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session?.user?.id) {
      return res.status(401).send({
        message: "Please login first.",
      });
    }

    if (session.user.role !== "OPERATOR") {
      return res.status(403).send({
        message: "Operator access required.",
      });
    }

    const bookings = await bookingService.getOperatorBookings(
      session.user.id,
    );

    return res.status(200).send({
      message: "Operator bookings retrieved successfully.",
      data: bookings,
    });
  } catch (error) {
    console.error("Get operator bookings error:", error);

    return res.status(500).send({
      message: "Failed to retrieve operator bookings.",
    });
  }
};


const getMyBookings = async (req: Request, res: Response) => {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session?.user?.id) {
      return res.status(401).send({
        message: "Please login first.",
      });
    }

    if (session.user.role !== "PASSENGER") {
      return res.status(403).send({
        message: "Passenger access required.",
      });
    }

    const bookings = await bookingService.getMyBookings(
      session.user.id,
    );

    return res.status(200).send({
      message: "Your bookings retrieved successfully.",
      data: bookings,
    });
  } catch (error) {
    console.error("Get passenger bookings error:", error);

    return res.status(500).send({
      message: "Failed to retrieve your bookings.",
    });
  }
};


export default {
    createBooking,
    getOperatorBookingCount,
    getOperatorBookings,
    getMyBookings,
};
