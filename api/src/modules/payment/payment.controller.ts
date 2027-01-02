
import type { Request, Response } from "express";
import type { AuthenticatedUser } from "../../middleware/auth.middleware.ts";

import {
  buildPaginationMeta,
  parsePagination,
} from "../../lib/pagination.ts";
import paymentService from "./payment.service.ts";
import { requireEnvUrl } from "../../config/env.ts";


const getMyPayments = async (req: Request, res: Response) => {
  try {
    const user: AuthenticatedUser | undefined = res.locals.authUser;

    if (!user?.id) {
      return res.status(401).send({
        message: "Please login first.",
      })
    }

    if (user.role !== "PASSENGER") {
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
      user.id,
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
    // 1. Get authenticated user
    const user: AuthenticatedUser | undefined = res.locals.authUser;

    if (!user?.id) {
      return res.status(401).send({
        message: "Please login to make payment.",
      });
    }

    // 2. Only passengers can make payment
    if (user.role !== "PASSENGER") {
      return res.status(403).send({
        message: "Only passengers can make payment.",
      });
    }

    // 3. Load persisted customer information (JWT auth only carries id,
    // email, and role).
    const customer = await paymentService.loadPaymentCustomer(user.id);

    if (!customer) {
      return res.status(401).send({
        message: "Please login to make payment.",
      });
    }

    console.log("Payment customer field check:", {
      name: Boolean(customer.name?.trim()),
      email: Boolean(customer.email?.trim()),
      phoneNumber: Boolean(customer.phoneNumber?.trim()),
      address: Boolean(customer.address?.trim()),
      city: Boolean(customer.city?.trim()),
    });

    // 4. Start payment
    const result = await paymentService.startPayment({
      bookingId: req.body.bookingId,
      passengerId: user.id,

      customer: {
        name: customer.name,
        email: customer.email,
        phoneNumber: customer.phoneNumber,
        address: customer.address ?? undefined,
        city: customer.city ?? undefined,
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

const sendProviderVerificationFailure = (res: Response) =>
  res.status(401).send({
    code: "PROVIDER_VERIFICATION_FAILED",
    message: "Provider verification failed.",
  });

const successCallback = async (req: Request, res: Response) => {
  try {
    const result = await paymentService.processSuccessNotification(
      req.body ?? {},
    );

    switch (result.status) {
      case "verified":
        if (
          result.outcome === "CONFIRMED" ||
          result.outcome === "PAID_UNCONFIRMED"
        ) {
          const webUrl = requireEnvUrl("WEB_URL");
          return res.redirect(
            `${webUrl}/payment/success?paymentId=${result.paymentId}`,
          );
        }

        return res.status(409).send({
          message: "Payment is not linked to a confirmable booking.",
        });

      case "verification-failed":
        return sendProviderVerificationFailure(res);

      case "invalid-payload":
      case "status-mismatch":
        return res.status(400).send({
          message: "Missing payment validation information.",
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
    const result = await paymentService.failPayment({
      payload: req.body ?? {},
    });

    switch (result.status) {
      case "failed": {
        const webUrl = requireEnvUrl("WEB_URL");
        return res.redirect(
          `${webUrl}/payment/failed?bookingId=${result.bookingId}&paymentId=${result.paymentId}`,
        );
      }

      case "verification-failed":
        return sendProviderVerificationFailure(res);

      case "invalid-payload":
      case "status-mismatch":
        return res.status(400).send({
          message: "Invalid payment failure callback.",
        });

      case "amount-mismatch":
      case "currency-mismatch":
        return res.status(400).send({
          message: "Payment verification failed.",
        });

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
    const result = await paymentService.cancelPayment({
      payload: req.body ?? {},
    });

    switch (result.status) {
      case "cancelled": {
        const webUrl = requireEnvUrl("WEB_URL");
        return res.redirect(
          `${webUrl}/payment/cancel?bookingId=${result.bookingId}&paymentId=${result.paymentId}`,
        );
      }

      case "verification-failed":
        return sendProviderVerificationFailure(res);

      case "invalid-payload":
      case "status-mismatch":
        return res.status(400).send({
          message: "Invalid payment cancellation callback.",
        });

      case "amount-mismatch":
      case "currency-mismatch":
        return res.status(400).send({
          message: "Payment verification failed.",
        });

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

const ipnCallback = async (req: Request, res: Response) => {
  try {
    const result = await paymentService.processIpnNotification(
      req.body ?? {},
    );

    switch (result.status) {
      case "verification-failed":
        return sendProviderVerificationFailure(res);

      case "invalid-payload":
        return res.status(400).send({
          message: "Invalid payment notification.",
        });

      case "verified":
        return res.status(200).send({
          received: true,
          duplicate: result.duplicate,
          outcome: result.outcome,
        });

      case "no-op":
        return res.status(200).send({
          received: true,
          duplicate: result.duplicate,
          outcome: "NO_OP",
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
    console.error("Payment IPN error:", error);

    return res.status(500).send({
      message: "Failed to process payment notification.",
    });
  }
};
//operator bookinf
const getOperatorBookingSummary = async (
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

    const summary = await paymentService.getOperatorBookingSummary(
      user.id,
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

    const operatorId = user.id;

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
    const user: AuthenticatedUser | undefined = res.locals.authUser;

    if (!user?.id) {
      return res.status(401).send({
        message: "Please login first.",
      });
    }

    if (user.role !== "ADMIN") {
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
  ipnCallback,
  getAllPayments,
  getOperatorBookingSummary,
  getMyPayments,
  getOperatorDashboardAnalytics,
  getAdminDashboardAnalytics,
};
