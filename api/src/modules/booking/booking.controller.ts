
import type { Request, Response } from "express";
import type { AuthenticatedUser } from "../../middleware/auth.middleware.ts";
import bookingService from "./booking.service.ts";
import ticketService from "./ticket.service.ts";
import {
    buildPaginationMeta,
    parsePagination,
} from "../../lib/pagination.ts";
import type { BookingStatus } from "./booking.model.ts";

const BOOKING_STATUSES: readonly BookingStatus[] = [
    "PENDING_PAYMENT",
    "CONFIRMED",
    "PAID_UNCONFIRMED",
    "CANCELLED",
    "EXPIRED",
];

const PAYMENT_FILTERS = ["PAID", "UNPAID"] as const;
const ADMIN_PAYMENT_STATUSES = [
    "PENDING",
    "SUCCEEDED",
    "FAILED",
    "CANCELLED",
    "EXPIRED",
    "NOT_INITIATED",
] as const;

type PaymentFilter = (typeof PAYMENT_FILTERS)[number];

// Reads an optional single-string query parameter. Returns undefined when
// absent or blank, and null when the parameter is repeated or non-string.
function readOptionalQuery(value: unknown): string | undefined | null {
    if (value === undefined) return undefined;
    if (typeof value !== "string") return null;

    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
}

const createBooking = async (req: Request, res: Response) => {
    try {
        const user: AuthenticatedUser | undefined = res.locals.authUser;

        if (!user?.id) {
            return res.status(401).send({
                message: "Please login to book a ticket.",
            });
        }

        if (user.role !== "PASSENGER") {
            return res.status(403).send({
                message: "Only passengers can book tickets.",
            });
        }


        const result = await bookingService.createBooking({
            passengerId: user.id,
            trainId: req.body.trainId,
            fromStation: req.body.fromStation,
            toStation: req.body.toStation,
            journeyDate: req.body.journeyDate,
            quantity: req.body.quantity,
            coachKey: req.body.coachKey,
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

            case "invalid-coach":
                return res.status(400).send({
                    message:
                        "Selected coach is not available for this train.",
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
        const user: AuthenticatedUser | undefined = res.locals.authUser;

        if (!user?.id) {
            return res.status(401).send({
                message: "Authentication required.",
            });
        }

        if (user.role !== "OPERATOR") {
            return res.status(403).send({
                message: "Operator access required.",
            });
        }

        const count = await bookingService.getOperatorBookingCount(
            user.id,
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
    const user: AuthenticatedUser | undefined = res.locals.authUser;

    if (!user?.id) {
      return res.status(401).send({
        message: "Please login first.",
      });
    }

    if (user.role !== "OPERATOR") {
      return res.status(403).send({
        message: "Operator access required.",
      });
    }

    const pagination = parsePagination(req.query);

    if (pagination.status === "invalid") {
      return res.status(400).send({ message: pagination.message });
    }

    const search = readOptionalQuery(req.query.search);

    if (search === null) {
      return res.status(400).send({
        message: "search must be a single string.",
      });
    }

    const status = readOptionalQuery(req.query.status);

    if (status === null) {
      return res.status(400).send({
        message: "status must be a single string.",
      });
    }

    if (
      status !== undefined &&
      !BOOKING_STATUSES.includes(status as BookingStatus)
    ) {
      return res.status(400).send({
        message: "status must be one of: PENDING_PAYMENT, CONFIRMED, PAID_UNCONFIRMED, CANCELLED, EXPIRED.",
      });
    }

    const result = await bookingService.getOperatorBookings(
      user.id,
      {
        ...pagination.params,
        ...(search !== undefined ? { search } : {}),
        ...(status !== undefined
          ? { status: status as BookingStatus }
          : {}),
      },
    );

    return res.status(200).send({
      message: "Operator bookings retrieved successfully.",
      data: result.items,
      pagination: buildPaginationMeta(
        pagination.params.page,
        pagination.params.limit,
        result.total,
      ),
    });
  } catch (error) {
    console.error("Get operator bookings error:", error);

    return res.status(500).send({
      message: "Failed to retrieve operator bookings.",
    });
  }
};

const getAdminBookings = async (req: Request, res: Response) => {
    try {
        const user: AuthenticatedUser | undefined = res.locals.authUser;

        if (!user?.id) {
            return res.status(401).send({ message: "Authentication required." });
        }
        if (user.role !== "ADMIN") {
            return res.status(403).send({ message: "Admin access required." });
        }

        const pagination = parsePagination(req.query);
        if (pagination.status === "invalid") {
            return res.status(400).send({ message: pagination.message });
        }

        const search = readOptionalQuery(req.query.search);
        const journeyDate = readOptionalQuery(req.query.journeyDate);
        const train = readOptionalQuery(req.query.train);
        const paymentStatus = readOptionalQuery(req.query.paymentStatus);
        const status = readOptionalQuery(req.query.status);

        if (
            search === null ||
            journeyDate === null ||
            train === null ||
            paymentStatus === null ||
            status === null
        ) {
            return res.status(400).send({
                message: "Query filters must be single string values.",
            });
        }
        if (
            journeyDate !== undefined &&
            !/^\d{4}-\d{2}-\d{2}$/.test(journeyDate)
        ) {
            return res.status(400).send({
                message: "journeyDate must use YYYY-MM-DD.",
            });
        }
        if (
            paymentStatus !== undefined &&
            !(ADMIN_PAYMENT_STATUSES as readonly string[]).includes(
                paymentStatus,
            )
        ) {
            return res.status(400).send({
                message: "paymentStatus is invalid.",
            });
        }
        if (
            status !== undefined &&
            !BOOKING_STATUSES.includes(status as BookingStatus)
        ) {
            return res.status(400).send({
                message: "status is invalid.",
            });
        }

        const result = await bookingService.getAdminBookings({
            ...pagination.params,
            ...(search !== undefined ? { search } : {}),
            ...(journeyDate !== undefined ? { journeyDate } : {}),
            ...(train !== undefined ? { train } : {}),
            ...(paymentStatus !== undefined
                ? {
                      paymentStatus:
                          paymentStatus as
                              | (typeof ADMIN_PAYMENT_STATUSES)[number],
                  }
                : {}),
            ...(status !== undefined
                ? { status: status as BookingStatus }
                : {}),
        });

        return res.status(200).send({
            message: "Admin booking history retrieved successfully.",
            data: result.items,
            pagination: buildPaginationMeta(
                pagination.params.page,
                pagination.params.limit,
                result.total,
            ),
        });
    } catch (error) {
        console.error("Get admin bookings error:", error);
        return res.status(500).send({
            message: "Failed to retrieve admin booking history.",
        });
    }
};


const getMyBookings = async (req: Request, res: Response) => {
  try {
    const user: AuthenticatedUser | undefined = res.locals.authUser;

    if (!user?.id) {
      return res.status(401).send({
        message: "Please login first.",
      });
    }

    if (user.role !== "PASSENGER") {
      return res.status(403).send({
        message: "Passenger access required.",
      });
    }

    const pagination = parsePagination(req.query);

    if (pagination.status === "invalid") {
      return res.status(400).send({ message: pagination.message });
    }

    const status = readOptionalQuery(req.query.status);

    if (status === null) {
      return res.status(400).send({
        message: "status must be a single string.",
      });
    }

    if (
      status !== undefined &&
      !BOOKING_STATUSES.includes(status as BookingStatus)
    ) {
      return res.status(400).send({
        message: "status must be one of: PENDING_PAYMENT, CONFIRMED, PAID_UNCONFIRMED, CANCELLED, EXPIRED.",
      });
    }

    const paymentStatus = readOptionalQuery(req.query.paymentStatus);

    if (paymentStatus === null) {
      return res.status(400).send({
        message: "paymentStatus must be a single string.",
      });
    }

    if (
      paymentStatus !== undefined &&
      !(PAYMENT_FILTERS as readonly string[]).includes(paymentStatus)
    ) {
      return res.status(400).send({
        message: "paymentStatus must be one of: PAID, UNPAID.",
      });
    }

    const result = await bookingService.getMyBookingsPage(
      user.id,
      {
        ...pagination.params,
        ...(status !== undefined
          ? { status: status as BookingStatus }
          : {}),
        ...(paymentStatus !== undefined
          ? { paymentStatus: paymentStatus as PaymentFilter }
          : {}),
      },
    );

    return res.status(200).send({
      message: "Your bookings retrieved successfully.",
      data: result.items,
      pagination: buildPaginationMeta(
        pagination.params.page,
        pagination.params.limit,
        result.total,
      ),
    });
  } catch (error) {
    console.error("Get passenger bookings error:", error);

    return res.status(500).send({
      message: "Failed to retrieve your bookings.",
    });
  }
};


const downloadTicket = async (req: Request, res: Response) => {
  try {
    const user: AuthenticatedUser | undefined = res.locals.authUser;

    if (!user?.id) {
      return res.status(401).send({
        message: "Please login first.",
      });
    }

    if (user.role !== "PASSENGER") {
      return res.status(403).send({
        message: "Passenger access required.",
      });
    }

    const bookingId = req.params.bookingId;

    if (typeof bookingId !== "string") {
      return res.status(400).send({
        message: "Invalid booking ID.",
      });
    }

    const result = await ticketService.generateTicketDownload(
      bookingId,
      user.id,
    );

    switch (result.status) {
      case "success": {
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="${result.filename}"`,
        );
        res.setHeader("Content-Length", String(result.pdf.length));
        res.setHeader("Cache-Control", "private, no-store");
        res.setHeader("X-Content-Type-Options", "nosniff");

        return res.status(200).send(result.pdf);
      }

      case "invalid-booking-id":
        return res.status(400).send({
          message: "Invalid booking ID.",
        });

      case "not-found":
        return res.status(404).send({
          message: "Booking not found.",
        });

      case "not-confirmed":
        return res.status(409).send({
          message: "Tickets can only be downloaded for confirmed bookings.",
        });

      case "payment-not-successful":
        return res.status(409).send({
          message:
            "Tickets can only be downloaded after a successful payment.",
        });

      case "train-not-found":
      case "passenger-not-found":
        return res.status(404).send({
          message: "Ticket details could not be found.",
        });
    }
  } catch (error) {
    console.error("Download ticket error:", error);

    return res.status(500).send({
      message: "Failed to generate ticket PDF.",
    });
  }
};

export default {
    createBooking,
    getOperatorBookingCount,
    getOperatorBookings,
    getAdminBookings,
    getMyBookings,
    downloadTicket,
};
