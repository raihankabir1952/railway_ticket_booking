
import type { Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";

import {
  buildPaginationMeta,
  parsePagination,
} from "../../lib/pagination.ts";
import paymentService from "./payment.service.ts";

// Load Better Auth lazily so importing the payment callback handlers does not
// initialize the auth adapter and its database client as a side effect.
const getAuth = async () => {
  const { auth } = await import("../../lib/auth.ts");
  return auth;
};


const getMyPayments = async (req: Request, res: Response) => {
  try {
    const auth = await getAuth();
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    })

    if (!session?.user?.id) {
      return res.status(401).send({
        message: "Please login first.",
      })
    }

    if (session.user.role !== "PASSENGER") {
      return res.status(403).send({
        message: "Passenger access required.",
      })
    }

    const pagination = parsePagination(req.query)

    if (pagination.status === "invalid") {
      return res.status(400).send({ message: pagination.message })
    }

    const { page, limit } = pagination.params

    const result = await paymentService.getMyPayments(
      session.user.id,
      page,
      limit,
    )

    return res.status(200).send({
      message: "Your payment history retrieved successfully.",
      data: result.items,
      pagination: buildPaginationMeta(page, limit, result.total),
      summary: result.summary,
    })
  } catch (error) {
    console.error("Get passenger payments error:", error)

    return res.status(500).send({
      message: "Failed to retrieve payment history.",
    })
  }
}


const startPayment = async (req: Request, res: Response) => {
  try {
    // 1. Get logged-in user session
    const auth = await getAuth();
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session?.user?.id) {
      return res.status(401).send({
        message: "Please login to make payment.",
      });
    }

    // 2. Only passengers can make payment
    if (session.user.role !== "PASSENGER") {
      return res.status(403).send({
        message: "Only passengers can make payment.",
      });
    }

    // 3. Check customer information
    console.log("Payment customer field check:", {
      name: Boolean(session.user.name?.trim()),
      email: Boolean(session.user.email?.trim()),
      phoneNumber: Boolean(session.user.phoneNumber?.trim()),
      address: Boolean(session.user.address?.trim()),
      city: Boolean(session.user.city?.trim()),
    });

    // 3. Start payment
    const result = await paymentService.startPayment({
      bookingId: req.body.bookingId,
      passengerId: session.user.id,

      customer: {
        name: session.user.name,
        email: session.user.email,
        phoneNumber: session.user.phoneNumber,
        address: session.user.address ?? undefined,
        city: session.user.city ?? undefined,
      },
    });

    // 4. Handle service response
    switch (result.status) {
      case "success":
        return res.status(200).send({
          message: "Payment session created successfully.",
          data: {
            paymentId: result.paymentId,
            gatewayPageURL: result.gatewayPageURL,
          },
        });

      case "invalid-booking-id":
        return res.status(400).send({
          message: "Invalid booking ID.",
        });

      case "booking-not-found":
        return res.status(404).send({
          message: "Booking not found.",
        });

      case "booking-not-pending":
        return res.status(409).send({
          message: "This booking is not waiting for payment.",
        });

      case "booking-expired":
        return res.status(409).send({
          message: "Booking reservation has expired.",
        });

      case "invalid-customer-info":
        return res.status(400).send({
          message: "Customer information is incomplete.",
        });

      case "invalid-amount":
        return res.status(400).send({
          message: "Invalid payment amount.",
        });

      case "payment-already-initiated":
        return res.status(409).send({
          message: "A payment session already exists for this booking.",
        });
    }
  } catch (error) {
    console.error("Start payment error:", error);

    return res.status(500).send({
      message: "Failed to initiate payment.",
    });
  }
};

const successCallback = async (req: Request, res: Response) => {
  try {
    const { val_id, tran_id } = req.body;

    if (
      typeof val_id !== "string" ||
      typeof tran_id !== "string" ||
      !val_id ||
      !tran_id
    ) {
      return res.status(400).send({
        message: "Missing payment validation information.",
      });
    }

    // Verify payment and confirm booking
    const result = await paymentService.verifyPayment({
      valId: val_id,
      transactionId: tran_id,
    });

    switch (result.status) {
      case "verified":
        if (
          result.outcome === "CONFIRMED" ||
          result.outcome === "PAID_UNCONFIRMED"
        ) {
          return res.redirect(
            `${process.env.WEB_URL}/payment/success?paymentId=${result.paymentId}`,
          );
        }

        return res.status(409).send({
          message: "Payment is not linked to a confirmable booking.",
        });

      case "payment-not-found":
        return res.status(404).send({
          message: "Payment record not found.",
        });

      case "payment-not-pending":
        return res.status(409).send({
          message: "Payment is not pending.",
        });

      case "booking-expired":
        return res.status(409).send({
          message: "Booking reservation has expired.",
        });

      case "booking-not-pending":
        return res.status(409).send({
          message: "Booking is not waiting for payment.",
        });

      case "validation-failed":
      case "transaction-mismatch":
      case "amount-mismatch":
      case "currency-mismatch":
        return res.status(400).send({
          message: "Payment verification failed.",
        });

      case "risk-review":
        return res.status(202).send({
          message: "Payment requires manual review.",
        });
    }
  } catch (error) {
    console.error("Payment verification error:", error);

    return res.status(500).send({
      message: "Failed to verify payment.",
    });
  }
};

//fail payment 
const failCallback = async (req: Request, res: Response) => {
  try {
    const { tran_id } = req.body;

    if (typeof tran_id !== "string" || !tran_id) {
      return res.status(400).send({
        message: "Missing transaction ID.",
      });
    }

    const result = await paymentService.failPayment({
      transactionId: tran_id,
    });

    switch (result.status) {
      case "failed":
        return res.redirect(
          `${process.env.WEB_URL}/payment/failed?bookingId=${result.bookingId}&paymentId=${result.paymentId}`,
        );

      case "payment-not-found":
        return res.status(404).send({
          message: "Payment not found.",
        });

      case "payment-not-pending":
        return res.status(409).send({
          message: "Payment is no longer pending.",
        });
    }
  } catch (error) {
    console.error("Payment failure callback error:", error);

    return res.status(500).send({
      message: "Failed to process payment failure.",
    });
  }
};

// Cancel Callback
const cancelCallback = async (req: Request, res: Response) => {
  try {
    const { tran_id } = req.body;

    if (typeof tran_id !== "string" || !tran_id) {
      return res.status(400).send({
        message: "Missing transaction ID.",
      });
    }

    const result = await paymentService.cancelPayment({
      transactionId: tran_id,
    });

    switch (result.status) {
      case "cancelled":
        return res.redirect(
          `${process.env.WEB_URL}/payment/cancel?bookingId=${result.bookingId}&paymentId=${result.paymentId}`,
        );

      case "payment-not-found":
        return res.status(404).send({
          message: "Payment not found.",
        });

      case "payment-not-pending":
        return res.status(409).send({
          message: "Payment is no longer pending.",
        });
    }
  } catch (error) {
    console.error("Payment cancellation callback error:", error);

    return res.status(500).send({
      message: "Failed to process payment cancellation.",
    });
  }
};
//operator bookinf
const getOperatorBookingSummary = async (
  req: Request,
  res: Response,
) => {
  try {
    const auth = await getAuth();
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

    const summary = await paymentService.getOperatorBookingSummary(
      session.user.id,
    );

    return res.status(200).send({
      message: "Operator booking summary retrieved successfully.",
      data: summary,
    });
  } catch (error) {
    console.error("Operator booking summary error:", error);

    return res.status(500).send({
      message: "Failed to load booking summary.",
    });
  }
};

const getOperatorDashboardAnalytics = async (
  req: Request,
  res: Response,
) => {
  try {
    const auth = await getAuth();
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

    const operatorId = session.user.id;

    const [summary, monthlySummary, topRevenueTrains] =
      await Promise.all([
        paymentService.getOperatorBookingSummary(operatorId),
        paymentService.getOperatorMonthlySummary(operatorId),
        paymentService.getOperatorTopRevenueTrains(operatorId),
      ]);

    return res.status(200).send({
      message: "Operator dashboard analytics retrieved successfully.",
      data: {
        summary,
        monthlySummary,
        topRevenueTrains,
      },
    });
  } catch (error) {
    console.error("Operator dashboard analytics error:", error);

    return res.status(500).send({
      message: "Failed to load operator dashboard analytics.",
    });
  }
};

const getAdminDashboardAnalytics = async (
  req: Request,
  res: Response,
) => {
  try {
    const auth = await getAuth();
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session?.user?.id) {
      return res.status(401).send({
        message: "Please login first.",
      });
    }

    if (session.user.role !== "ADMIN") {
      return res.status(403).send({
        message: "Admin access required.",
      });
    }

    const [
      summary,
      monthlySummary,
      topRevenueTrains,
    ] = await Promise.all([
      paymentService.getAdminDashboardSummary(),
      paymentService.getAdminMonthlySummary(),
      paymentService.getAdminTopRevenueTrains(),
    ]);

    return res.status(200).send({
      message: "Admin dashboard analytics retrieved successfully.",
      data: {
        summary,
        monthlySummary,
        topRevenueTrains,
      },
    });
  } catch (error) {
    console.error("Admin dashboard analytics error:", error);

    return res.status(500).send({
      message: "Failed to load admin dashboard analytics.",
    });
  }
};

//get all payment
const getAllPayments = async (req: Request, res: Response) => {
  try {
    const payments = await paymentService.loadAllPayments();

    return res.status(200).send({
      data: payments,
    });
  } catch (error) {
    console.error("Get payments error:", error);

    return res.status(500).send({
      message: "Failed to load payments.",
    });
  }
};

export default {
  startPayment,
  successCallback,
  failCallback,
  cancelCallback,
  getAllPayments,
  getOperatorBookingSummary,
  getMyPayments,
  getOperatorDashboardAnalytics,
  getAdminDashboardAnalytics,
};
