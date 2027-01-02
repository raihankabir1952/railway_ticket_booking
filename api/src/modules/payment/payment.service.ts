/// <reference path="../../types/sslcommerz-lts.d.ts" />
import { ObjectId, Long } from "mongodb";
import { randomBytes } from "node:crypto";
import SSLCommerzPayment from "sslcommerz-lts";
import { client } from "../../config/db.ts"
import { isSslCommerzLive, requireEnvUrl } from "../../config/env.ts"
import { trainCollection } from "../train/train.model.ts";
import { userCollection } from "../users/user.model.ts"

import { bookingCollection } from "../booking/booking.model.ts";
import {
  paymentsCollection,
  type Payment,
} from "./payment.model.ts";
import { PAID_UNCONFIRMED_NOTICE } from "./payment.constants.ts";
import {
  verifySslCommerzNotification,
  type VerifiedSslCommerzNotification,
} from "./payment.provider.ts";

interface StartPaymentInput {
  bookingId: string;
  passengerId: string;

  customer: {
    name: string;
    email: string;
    phoneNumber: string;
    address?: string;
    city?: string;
  };
}

const loadPaymentCustomer = async (passengerId: string) => {
  if (!ObjectId.isValid(passengerId)) {
    return null;
  }

  const user = await userCollection.findOne({
    _id: new ObjectId(passengerId),
  });

  if (!user) {
    return null;
  }

  return {
    name: user.name,
    email: user.email,
    phoneNumber: user.phoneNumber ?? "",
    address: user.address,
    city: user.city,
  };
};

const startPayment = async (input: StartPaymentInput) => {
  const { bookingId, passengerId, customer } = input;

  // 1. Validate booking ID
  if (!ObjectId.isValid(bookingId)) {
    return { status: "invalid-booking-id" as const };
  }

  // 2. Find booking and verify ownership
  const booking = await bookingCollection.findOne({
    _id: new ObjectId(bookingId),
    passengerId,
  });

  if (!booking) {
    return { status: "booking-not-found" as const };
  }

  // 3. Check booking status
  if (booking.status !== "PENDING_PAYMENT") {
    return { status: "booking-not-pending" as const };
  }

  // 4. Check reservation expiry
  if (booking.expiresAt <= new Date()) {
    await bookingCollection.updateOne(
      { _id: booking._id, status: "PENDING_PAYMENT" },
      {
        $set: {
          status: "EXPIRED",
          updatedAt: new Date(),
        },
      },
    );

    return { status: "booking-expired" as const };
  }

  // 5. Validate customer information
  if (
    !customer.name ||
    !customer.email ||
    !customer.phoneNumber
  ) {
    return { status: "invalid-customer-info" as const };
  }

  // 6. Convert minor unit to BDT
  const totalAmount = booking.totalFareMinor / 100;

  if (
    !Number.isFinite(totalAmount) ||
    totalAmount < 10 ||
    totalAmount > 500000
  ) {
    return { status: "invalid-amount" as const };
  }

  // 7. Prevent duplicate pending payment sessions
  const existingPayment = await paymentsCollection.findOne({
    bookingId: booking._id,
    status: "PENDING",
  });

  if (existingPayment) {
    return { status: "payment-already-initiated" as const };
  }

  // 8. Generate unique transaction ID
  const transactionId =
    `RAIL${Date.now()}${randomBytes(4).toString("hex")}`;

  const now = new Date();

  // 9. Create payment record
  const payment: Payment = {
    _id: new ObjectId(),
    bookingId: booking._id,
    provider: "SSLCOMMERZ",
    providerTransactionId: transactionId,
    status: "PENDING",
    amount: {
      amountMinor: Long.fromNumber(booking.totalFareMinor),
      currency: "BDT",
    },
    createdAt: now,
    updatedAt: now,
  };

  await paymentsCollection.insertOne(payment);

  try {
    // 10. Initialize SSLCommerz
    const apiBaseUrl = requireEnvUrl("API_BASE_URL");
    const sslcz = new SSLCommerzPayment(
      process.env.SSLCOMMERZ_STORE_ID ?? "",
      process.env.SSLCOMMERZ_STORE_PASSWORD ?? "",
      isSslCommerzLive(),
    );

    const apiResponse = await sslcz.init({
      total_amount: totalAmount.toFixed(2),
      currency: "BDT",
      tran_id: transactionId,

      success_url: `${apiBaseUrl}/api/v1/payments/success`,
      fail_url: `${apiBaseUrl}/api/v1/payments/fail`,
      cancel_url: `${apiBaseUrl}/api/v1/payments/cancel`,
      ipn_url: `${apiBaseUrl}/api/v1/payments/ipn`,

      shipping_method: "NO",
      product_name: "Railway Ticket",
      product_category: "Travel",
      product_profile: "general",

      cus_name: customer.name,
      cus_email: customer.email,
      cus_phone: customer.phoneNumber,
      cus_country: "Bangladesh",

      ...(customer.address && {
        cus_add1: customer.address,
      }),

      ...(customer.city && {
        cus_city: customer.city,
      }),
    });
    console.log("SSLCommerz init response:", {
      status: apiResponse.status,
      hasSessionKey: Boolean(apiResponse.sessionkey),
      hasGatewayPageURL: Boolean(apiResponse.GatewayPageURL),
      failedreason: apiResponse.failedreason ?? null,
    });

    if (
      apiResponse.status !== "SUCCESS" ||
      !apiResponse.GatewayPageURL
    ) {
      throw new Error(
        apiResponse.failedreason || "SSLCommerz session creation failed.",
      );
    }

    // 11. Save SSLCommerz session information
    await paymentsCollection.updateOne(
      { _id: payment._id },
      {
        $set: {
          providerSessionKey: apiResponse.sessionkey,
          gatewayPageURL: apiResponse.GatewayPageURL,
          updatedAt: new Date(),
        },
      },
    );

    return {
      status: "success" as const,
      paymentId: payment._id,
      gatewayPageURL: apiResponse.GatewayPageURL,
    };
  } catch (error) {
    // 12. Mark payment as failed if session creation fails
    await paymentsCollection.updateOne(
      { _id: payment._id },
      {
        $set: {
          status: "FAILED",
          updatedAt: new Date(),
        },
      },
    );

    throw error;
  }
};


const getMyPayments = async (
  passengerId: string,
  page: number,
  limit: number,
) => {
  // 1. Find passenger bookings
  const bookings = await bookingCollection
    .find({ passengerId }, { projection: { _id: 1 } })
    .toArray()

  const bookingIds = bookings.map((booking) => booking._id)

  if (bookingIds.length === 0) {
    return {
      items: [],
      total: 0,
      summary: {
        successfulCount: 0,
        successfulAmountMinor: 0,
      },
    }
  }

  const paymentFilter = { bookingId: { $in: bookingIds } }

  // 2. Count the whole history and summarise successful payments across it,
  // so the page itself can stay small without skewing the totals.
  const [total, summaryRows] = await Promise.all([
    paymentsCollection.countDocuments(paymentFilter),
    paymentsCollection
      .aggregate<{
        _id: null
        successfulCount: number
        successfulAmountMinor: Long
      }>([
        {
          $match: {
            ...paymentFilter,
            status: "SUCCEEDED",
          },
        },
        {
          $group: {
            _id: null,
            successfulCount: { $sum: 1 },
            successfulAmountMinor: {
              $sum: "$amount.amountMinor",
            },
          },
        },
      ])
      .toArray(),
  ])

  const summary = {
    successfulCount: summaryRows[0]?.successfulCount ?? 0,
    successfulAmountMinor: Number(
      summaryRows[0]?.successfulAmountMinor ?? 0,
    ),
  }

  if (total === 0) {
    return { items: [], total, summary }
  }

  // 3. Read one page of payments of those bookings
  const payments = await paymentsCollection
    .find(paymentFilter)
    .sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .toArray()

  // 4. Find related bookings for this page
  const pageBookingIds = payments.map((payment) => payment.bookingId)

  const pageBookings = await bookingCollection
    .find({ _id: { $in: pageBookingIds } })
    .toArray()

  // 5. Find related trains
  const trainIds = [
    ...new Set(pageBookings.map((booking) => booking.trainId)),
  ]

  const trains = await trainCollection
    .find({ _id: { $in: trainIds } })
    .toArray()

  // 6. Create lookup maps
  const bookingMap = new Map(
    pageBookings.map((booking) => [booking._id.toString(), booking]),
  )

  const trainMap = new Map(
    trains.map((train) => [train._id.toString(), train]),
  )

  // 7. Return payment history
  const items = payments.map((payment) => {
    const booking = bookingMap.get(payment.bookingId.toString())
    const train = booking
      ? trainMap.get(booking.trainId.toString())
      : undefined

    return {
      id: payment._id.toString(),
      transactionId: payment.providerTransactionId,
      trainName: train?.name ?? "Unknown Train",
      trainNumber: train?.number ?? "N/A",
      fromStation: booking?.fromStationName ?? "N/A",
      toStation: booking?.toStationName ?? "N/A",
      journeyDate: booking?.journeyDate ?? "",
      quantity: booking?.quantity ?? 0,
      coachLabel: booking?.coachLabel ?? null,
      amountMinor: Number(payment.amount.amountMinor),
      currency: payment.amount.currency,
      provider: payment.provider,
      status: payment.status,
      bookingStatus: booking?.status ?? null,
      notice:
        payment.status === "SUCCEEDED" &&
        booking?.status === "PAID_UNCONFIRMED"
          ? PAID_UNCONFIRMED_NOTICE
          : null,
      paymentDate: payment.createdAt,
    }
  })

  return { items, total, summary }
}



interface VerifyPaymentInput {
  valId: string;
  transactionId: string;
  amountMinor?: number;
  currency?: string;
}

interface FailPaymentInput {
  payload: unknown;
}

interface CancelPaymentInput {
  payload: unknown;
}

type VerifiedPaymentOutcome = "CONFIRMED" | "PAID_UNCONFIRMED" | "NO_OP";

const resolveBookingOutcome = (
  bookingStatus?: string | null,
): VerifiedPaymentOutcome => {
  if (bookingStatus === "CONFIRMED") return "CONFIRMED";
  if (bookingStatus === "PAID_UNCONFIRMED") return "PAID_UNCONFIRMED";
  return "NO_OP";
};

const buildVerifiedResult = (
  payment: Pick<Payment, "_id" | "bookingId">,
  outcome: VerifiedPaymentOutcome,
  duplicate: boolean,
) => {
  return {
    status: "verified" as const,
    outcome,
    duplicate,
    paymentId: payment._id,
    bookingId: payment.bookingId,
    ...(outcome === "PAID_UNCONFIRMED"
      ? { notice: PAID_UNCONFIRMED_NOTICE }
      : {}),
  };
};

const verifyPayment = async (input: VerifyPaymentInput) => {
  const { valId, transactionId } = input;

  // 1. Find payment using our transaction ID
  const payment = await paymentsCollection.findOne({
    providerTransactionId: transactionId,
    provider: "SSLCOMMERZ",
  });

  if (!payment) {
    return { status: "payment-not-found" as const };
  }

  // 1b. When called from a verified provider notification, the signed
  // callback amount and currency must also match the stored payment.
  if (input.amountMinor !== undefined) {
    const storedAmountMinor = Number(payment.amount.amountMinor);

    if (
      !Number.isFinite(input.amountMinor) ||
      input.amountMinor !== storedAmountMinor
    ) {
      return { status: "amount-mismatch" as const };
    }
  }

  if (
    input.currency !== undefined &&
    input.currency !== payment.amount.currency
  ) {
    return { status: "currency-mismatch" as const };
  }

  // 2. Duplicate callbacks for an already successful payment are no-ops.
  // The stored provider validation reference proves the transaction was
  // verified; reject a replay that does not match it instead of trusting an
  // arbitrary callback val_id or bypassing provider verification.
  if (payment.status === "SUCCEEDED") {
    if (
      !payment.providerValidationId ||
      payment.providerValidationId !== valId
    ) {
      return { status: "validation-failed" as const };
    }

    const booking = await bookingCollection.findOne({
      _id: payment.bookingId,
    });

    return buildVerifiedResult(
      payment,
      resolveBookingOutcome(booking?.status),
      true,
    );
  }

  if (payment.status !== "PENDING" && payment.status !== "EXPIRED") {
    return { status: "payment-not-pending" as const };
  }

  // 3. Validate transaction with SSLCommerz
  const sslcz = new SSLCommerzPayment(
    process.env.SSLCOMMERZ_STORE_ID ?? "",
    process.env.SSLCOMMERZ_STORE_PASSWORD ?? "",
    isSslCommerzLive(),
  );

  const validation = await sslcz.validate({
    val_id: valId,
  });

  // 4. Check validation status
  if (
    validation.status !== "VALID" &&
    validation.status !== "VALIDATED"
  ) {
    return { status: "validation-failed" as const };
  }

  // 5. Match transaction ID
  if (validation.tran_id !== payment.providerTransactionId) {
    return { status: "transaction-mismatch" as const };
  }

  // 6. Match amount
  const validatedAmountMinor = Math.round(
    Number(validation.amount) * 100,
  );

  const storedAmountMinor = Number(
    payment.amount.amountMinor
  );

  if (
    !Number.isFinite(validatedAmountMinor) ||
    validatedAmountMinor !== storedAmountMinor
  ) {
    return { status: "amount-mismatch" as const };
  }

  // 7. Match currency
  if (validation.currency !== payment.amount.currency) {
    return { status: "currency-mismatch" as const };
  }

  // 8. Hold high-risk transactions for review
  if (validation.risk_level === "1") {
    return { status: "risk-review" as const };
  }

  // 9. Confirm or record late success atomically
  const session = client.startSession();

  type VerifyTransactionResult =
    | {
        kind: "verified";
        outcome: VerifiedPaymentOutcome;
        duplicate: boolean;
      }
    | {
        kind: "status";
        status:
          | "booking-expired"
          | "booking-not-pending"
          | "payment-not-pending";
      };

  let txResult: VerifyTransactionResult;

  try {
    txResult = await session.withTransaction(
      async (): Promise<VerifyTransactionResult> => {
        const currentPayment = await paymentsCollection.findOne(
          { _id: payment._id },
          { session },
        );

        if (!currentPayment) {
          return { kind: "status", status: "payment-not-pending" };
        }

        // Another callback or retry already committed the success. This
        // callback has already passed provider validation above.
        if (currentPayment.status === "SUCCEEDED") {
          const booking = await bookingCollection.findOne(
            { _id: currentPayment.bookingId },
            { session },
          );

          return {
            kind: "verified",
            outcome: resolveBookingOutcome(booking?.status),
            duplicate: true,
          };
        }

        const now = new Date();

        // Step 2 / Option A: provider-verified late success for an expired
        // payment and expired booking. No capacity is allocated and no ticket
        // is issued.
        if (currentPayment.status === "EXPIRED") {
          const booking = await bookingCollection.findOne(
            { _id: currentPayment.bookingId },
            { session },
          );

          if (!booking || booking.status !== "EXPIRED") {
            return { kind: "status", status: "booking-not-pending" };
          }

          const bookingUpdate = await bookingCollection.updateOne(
            { _id: booking._id, status: "EXPIRED" },
            {
              $set: {
                status: "PAID_UNCONFIRMED",
                updatedAt: now,
              },
            },
            { session },
          );

          if (bookingUpdate.modifiedCount !== 1) {
            throw new Error("Late payment booking update failed.");
          }

          const paymentUpdate = await paymentsCollection.updateOne(
            { _id: currentPayment._id, status: "EXPIRED" },
            {
              $set: {
                status: "SUCCEEDED",
                providerValidationId: valId,
                receivedAt: now,
                updatedAt: now,
              },
            },
            { session },
          );

          if (paymentUpdate.modifiedCount !== 1) {
            throw new Error("Late payment confirmation failed.");
          }

          return {
            kind: "verified",
            outcome: "PAID_UNCONFIRMED",
            duplicate: false,
          };
        }

        if (currentPayment.status !== "PENDING") {
          return { kind: "status", status: "payment-not-pending" };
        }

        const booking = await bookingCollection.findOne(
          { _id: currentPayment.bookingId },
          { session },
        );

        if (!booking || booking.status !== "PENDING_PAYMENT") {
          return { kind: "status", status: "booking-not-pending" };
        }

        if (booking.expiresAt <= now) {
          const expiryUpdate = await bookingCollection.updateOne(
            { _id: booking._id, status: "PENDING_PAYMENT" },
            {
              $set: {
                status: "EXPIRED",
                updatedAt: now,
              },
            },
            { session },
          );

          if (expiryUpdate.modifiedCount !== 1) {
            throw new Error("Booking expiration update failed.");
          }

          return { kind: "status", status: "booking-expired" };
        }

        const bookingUpdate = await bookingCollection.updateOne(
          { _id: booking._id, status: "PENDING_PAYMENT" },
          {
            $set: {
              status: "CONFIRMED",
              updatedAt: now,
            },
          },
          { session },
        );

        if (bookingUpdate.modifiedCount !== 1) {
          throw new Error("Booking confirmation failed.");
        }

        const paymentUpdate = await paymentsCollection.updateOne(
          { _id: currentPayment._id, status: "PENDING" },
          {
            $set: {
              status: "SUCCEEDED",
              providerValidationId: valId,
              receivedAt: now,
              updatedAt: now,
            },
          },
          { session },
        );

        if (paymentUpdate.modifiedCount !== 1) {
          throw new Error("Payment confirmation failed.");
        }

        return {
          kind: "verified",
          outcome: "CONFIRMED",
          duplicate: false,
        };
      },
      {
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" },
      },
    );
  } finally {
    await session.endSession();
  }

  if (txResult.kind === "status") {
    return { status: txResult.status };
  }

  return buildVerifiedResult(payment, txResult.outcome, txResult.duplicate);
};

const verifyProviderNotification = (payload: unknown) =>
  verifySslCommerzNotification(payload, {
    storeId: process.env.SSLCOMMERZ_STORE_ID ?? "",
    storePassword: process.env.SSLCOMMERZ_STORE_PASSWORD ?? "",
  });

const processVerifiedSuccess = async (
  notification: VerifiedSslCommerzNotification,
) => {
  if (
    notification.status !== "VALID" &&
    notification.status !== "VALIDATED"
  ) {
    return { status: "status-mismatch" as const };
  }

  if (
    !notification.validationId ||
    notification.amountMinor === null ||
    !notification.currency
  ) {
    return { status: "invalid-payload" as const };
  }

  return verifyPayment({
    valId: notification.validationId,
    transactionId: notification.transactionId,
    amountMinor: notification.amountMinor,
    currency: notification.currency,
  });
};

const processSuccessNotification = async (payload: unknown) => {
  const verification = verifyProviderNotification(payload);

  if (verification.status !== "verified") return verification;

  return processVerifiedSuccess(verification.notification);
};

const transitionPaymentToTerminal = async (
  notification: VerifiedSslCommerzNotification,
  targetStatus: "FAILED" | "CANCELLED",
) => {
  if (notification.amountMinor === null || !notification.currency) {
    return { status: "invalid-payload" as const };
  }

  const payment = await paymentsCollection.findOne({
    providerTransactionId: notification.transactionId,
    provider: "SSLCOMMERZ",
  });

  if (!payment) {
    return { status: "payment-not-found" as const };
  }

  if (
    notification.amountMinor !== Number(payment.amount.amountMinor)
  ) {
    return { status: "amount-mismatch" as const };
  }

  if (notification.currency !== payment.amount.currency) {
    return { status: "currency-mismatch" as const };
  }

  // A successful payment can never be downgraded by a later verified
  // failure/cancellation callback or IPN.
  if (payment.status !== "PENDING") {
    return { status: "payment-not-pending" as const };
  }

  const now = new Date();

  const result = await paymentsCollection.updateOne(
    {
      _id: payment._id,
      status: "PENDING",
    },
    {
      $set: {
        status: targetStatus,
        updatedAt: now,
      },
    },
  );

  if (result.modifiedCount !== 1) {
    return { status: "payment-not-pending" as const };
  }

  return targetStatus === "FAILED"
    ? {
        status: "failed" as const,
        paymentId: payment._id,
        bookingId: payment.bookingId,
      }
    : {
        status: "cancelled" as const,
        paymentId: payment._id,
        bookingId: payment.bookingId,
      };
};

const processTerminalCallback = async (
  payload: unknown,
  expectedStatus: "FAILED" | "CANCELLED",
) => {
  const verification = verifyProviderNotification(payload);

  if (verification.status !== "verified") return verification;

  const { notification } = verification;

  if (notification.status !== expectedStatus) {
    return { status: "status-mismatch" as const };
  }

  return transitionPaymentToTerminal(notification, expectedStatus);
};

//Fail Payment
const failPayment = async (input: FailPaymentInput) =>
  processTerminalCallback(input.payload, "FAILED");

// Cancel Payment
const cancelPayment = async (input: CancelPaymentInput) =>
  processTerminalCallback(input.payload, "CANCELLED");

const processIpnNotification = async (payload: unknown) => {
  const verification = verifyProviderNotification(payload);

  if (verification.status !== "verified") return verification;

  const { notification } = verification;

  if (
    notification.status === "VALID" ||
    notification.status === "VALIDATED"
  ) {
    const result = await processVerifiedSuccess(notification);

    if (result.status === "verified") return result;

    switch (result.status) {
      case "payment-not-found":
      case "payment-not-pending":
      case "booking-expired":
      case "booking-not-pending":
        return { status: "no-op" as const, duplicate: false };
      default:
        return result;
    }
  }

  if (
    notification.status === "FAILED" ||
    notification.status === "CANCELLED"
  ) {
    const result = await transitionPaymentToTerminal(
      notification,
      notification.status,
    );

    switch (result.status) {
      case "failed":
      case "cancelled":
      case "payment-not-found":
        return { status: "no-op" as const, duplicate: false };
      case "payment-not-pending":
        return { status: "no-op" as const, duplicate: true };
      default:
        return result;
    }
  }

  return { status: "no-op" as const, duplicate: false };
};

const loadAllPayments = async () => {
  return paymentsCollection.find().toArray();
};


const getOperatorBookingSummary = async (operatorId: string) => {
  const result = await bookingCollection
    .aggregate([
      // 1. Join trains collection
      {
        $lookup: {
          from: "trains",
          localField: "trainId",
          foreignField: "_id",
          as: "train",
        },
      },

      // 2. Get train document
      {
        $unwind: "$train",
      },

      // 3. Only this operator's bookings
      {
        $match: {
          "train.operatorId": operatorId,
        },
      },

      // 4. Join payments collection
      {
        $lookup: {
          from: "payments",
          localField: "_id",
          foreignField: "bookingId",
          as: "payments",
        },
      },

      // 5. Calculate statistics
      {
        $group: {
          _id: null,

          totalBookings: {
            $sum: 1,
          },

          confirmedBookings: {
            $sum: {
              $cond: [
                { $eq: ["$status", "CONFIRMED"] },
                1,
                0,
              ],
            },
          },

          pendingPayments: {
            $sum: {
              $size: {
                $filter: {
                  input: "$payments",
                  as: "payment",
                  cond: {
                    $eq: ["$$payment.status", "PENDING"],
                  },
                },
              },
            },
          },

          totalRevenueMinor: {
            $sum: {
              $cond: [
                { $eq: ["$status", "CONFIRMED"] },

                {
                  $reduce: {
                    input: {
                      $filter: {
                        input: "$payments",
                        as: "payment",
                        cond: {
                          $eq: ["$$payment.status", "SUCCEEDED"],
                        },
                      },
                    },
                    initialValue: 0,
                    in: {
                      $add: [
                        "$$value",
                        "$$this.amount.amountMinor",
                      ],
                    },
                  },
                },

                0,
              ],
            },
          },
        },
      },

      // 6. Remove unnecessary field
      {
        $project: {
          _id: 0,
        },
      },
    ])
    .toArray();

  if (result.length === 0) {
    return {
      totalBookings: 0,
      confirmedBookings: 0,
      pendingPayments: 0,
      totalRevenueMinor: 0,
    };
  }

  return {
    totalBookings: result[0].totalBookings,
    confirmedBookings: result[0].confirmedBookings,
    pendingPayments: result[0].pendingPayments,
    totalRevenueMinor: Number(result[0].totalRevenueMinor),
  };
};

const getAdminDashboardSummary = async () => {
  const [
    userStats,
    trainStats,
    bookingStats,
    revenueStats,
  ] = await Promise.all([
    // 1. User statistics
    userCollection.aggregate([
      {
        $group: {
          _id: "$role",
          count: { $sum: 1 },
        },
      },
    ]).toArray(),

    // 2. Train statistics
    trainCollection.aggregate([
      {
        $group: {
          _id: null,
          totalTrains: { $sum: 1 },
          activeTrains: {
            $sum: {
              $cond: [{ $eq: ["$status", "ACTIVE"] }, 1, 0],
            },
          },
        },
      },
    ]).toArray(),

    // 3. Booking statistics
    bookingCollection.aggregate([
      {
        $group: {
          _id: null,
          totalBookings: { $sum: 1 },
          confirmedBookings: {
            $sum: {
              $cond: [{ $eq: ["$status", "CONFIRMED"] }, 1, 0],
            },
          },
        },
      },
    ]).toArray(),

    // 4. Successful payment revenue
    paymentsCollection.aggregate([
      {
        $match: {
          status: "SUCCEEDED",
        },
      },
      {
        $group: {
          _id: null,
          totalRevenueMinor: {
            $sum: "$amount.amountMinor",
          },
        },
      },
    ]).toArray(),
  ]);

  const getUserCount = (role: string) =>
    userStats.find((item) => item._id === role)?.count ?? 0;

  return {
    totalUsers:
      userStats.reduce((total, item) => total + item.count, 0),
    totalPassengers: getUserCount("PASSENGER"),
    totalOperators: getUserCount("OPERATOR"),
    totalAdmins: getUserCount("ADMIN"),

    totalTrains: trainStats[0]?.totalTrains ?? 0,
    activeTrains: trainStats[0]?.activeTrains ?? 0,

    totalBookings: bookingStats[0]?.totalBookings ?? 0,
    confirmedBookings: bookingStats[0]?.confirmedBookings ?? 0,

    totalRevenueMinor: Number(
      revenueStats[0]?.totalRevenueMinor ?? 0,
    ),
  };
};


const getAdminMonthlySummary = async () => {
  const now = new Date();

  // Current date and month in Bangladesh timezone
  const dhakaNow = new Date(now.getTime() + 6 * 60 * 60 * 1000);

  const currentYear = dhakaNow.getUTCFullYear();
  const currentMonth = dhakaNow.getUTCMonth();

  // Start of the last 12 months in Bangladesh time
  const startDate = new Date(
    Date.UTC(currentYear, currentMonth - 11, 1) -
    6 * 60 * 60 * 1000,
  );

  // 1. Monthly bookings
  const monthlyBookings = await bookingCollection
    .aggregate([
      {
        $match: {
          createdAt: {
            $gte: startDate,
            $lte: now,
          },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m",
              date: "$createdAt",
              timezone: "Asia/Dhaka",
            },
          },
          totalBookings: { $sum: 1 },
        },
      },
    ])
    .toArray();

  // 2. Monthly successful payment revenue
  const monthlyRevenue = await paymentsCollection
    .aggregate([
      {
        $match: {
          status: "SUCCEEDED",
          receivedAt: {
            $gte: startDate,
            $lte: now,
          },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m",
              date: "$receivedAt",
              timezone: "Asia/Dhaka",
            },
          },
          totalRevenueMinor: {
            $sum: "$amount.amountMinor",
          },
        },
      },
    ])
    .toArray();

  const bookingMap = new Map(
    monthlyBookings.map((item) => [
      item._id,
      item.totalBookings,
    ]),
  );

  const revenueMap = new Map(
    monthlyRevenue.map((item) => [
      item._id,
      Number(item.totalRevenueMinor),
    ]),
  );

  const months = [];

  for (let i = 0; i < 12; i++) {
    const date = new Date(
      Date.UTC(currentYear, currentMonth - 11 + i, 1),
    );

    const monthKey = date.toISOString().slice(0, 7);

    months.push({
      month: monthKey,
      totalBookings: bookingMap.get(monthKey) ?? 0,
      totalRevenueMinor: revenueMap.get(monthKey) ?? 0,
    });
  }

  return months;
};

const getAdminTopRevenueTrains = async () => {
  const result = await trainCollection.aggregate([
    // 1. Join bookings
    {
      $lookup: {
        from: "bookings",
        localField: "_id",
        foreignField: "trainId",
        as: "bookings",
      },
    },
    { $unwind: "$bookings" },

    // 2. Only confirmed bookings
    {
      $match: {
        "bookings.status": "CONFIRMED",
      },
    },

    // 3. Join payments
    {
      $lookup: {
        from: "payments",
        localField: "bookings._id",
        foreignField: "bookingId",
        as: "payments",
      },
    },
    { $unwind: "$payments" },

    // 4. Only successful payments
    {
      $match: {
        "payments.status": "SUCCEEDED",
      },
    },

    // 5. Group payments by booking
    {
      $group: {
        _id: {
          trainId: "$_id",
          bookingId: "$bookings._id",
        },
        trainName: { $first: "$name" },
        trainNumber: { $first: "$number" },
        operatorId: { $first: "$operatorId" },
        quantity: { $first: "$bookings.quantity" },
        bookingRevenueMinor: {
          $sum: "$payments.amount.amountMinor",
        },
      },
    },

    // 6. Group bookings by train
    {
      $group: {
        _id: "$_id.trainId",
        trainName: { $first: "$trainName" },
        trainNumber: { $first: "$trainNumber" },
        operatorId: { $first: "$operatorId" },
        totalBookings: { $sum: 1 },
        ticketsSold: { $sum: "$quantity" },
        totalRevenueMinor: {
          $sum: "$bookingRevenueMinor",
        },
      },
    },

    // 7. Find operator name
    {
      $lookup: {
        from: "user",
        let: { operatorId: "$operatorId" },
        pipeline: [
          {
            $match: {
              $expr: {
                $eq: [
                  { $toString: "$_id" },
                  "$$operatorId",
                ],
              },
            },
          },
          {
            $project: {
              _id: 0,
              name: 1,
            },
          },
        ],
        as: "operator",
      },
    },

    {
      $addFields: {
        operatorName: {
          $ifNull: [
            { $arrayElemAt: ["$operator.name", 0] },
            "Unknown Operator",
          ],
        },
      },
    },

    // 8. Highest revenue first
    { $sort: { totalRevenueMinor: -1 } },
    { $limit: 5 },

    {
      $project: {
        _id: 0,
        trainId: "$_id",
        trainName: 1,
        trainNumber: 1,
        operatorName: 1,
        totalBookings: 1,
        ticketsSold: 1,
        totalRevenueMinor: 1,
      },
    },
  ]).toArray();

  return result.map((train) => ({
    ...train,
    totalRevenueMinor: Number(train.totalRevenueMinor),
  }));
};

const getOperatorMonthlySummary = async (operatorId: string) => {
  const now = new Date();

  // Last 12 months, including current month
  const startDate = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth() - 11,
      1,
    ) - 6 * 60 * 60 * 1000,
  );

  // 1. Monthly booking count
  const monthlyBookings = await bookingCollection
    .aggregate<{
      _id: string;
      totalBookings: number;
    }>([
      {
        $lookup: {
          from: "trains",
          localField: "trainId",
          foreignField: "_id",
          as: "train",
        },
      },
      {
        $unwind: "$train",
      },
      {
        $match: {
          "train.operatorId": operatorId,
          createdAt: { $gte: startDate, $lte: now },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m",
              date: "$createdAt",
              timezone: "Asia/Dhaka",
            },
          },
          totalBookings: { $sum: 1 },
        },
      },
    ])
    .toArray();

  // 2. Monthly successful payment revenue
  const monthlyRevenue = await bookingCollection
    .aggregate<{
      _id: string;
      totalRevenueMinor: number;
    }>([
      {
        $lookup: {
          from: "trains",
          localField: "trainId",
          foreignField: "_id",
          as: "train",
        },
      },
      {
        $unwind: "$train",
      },
      {
        $match: {
          "train.operatorId": operatorId,
          status: "CONFIRMED",
        },
      },
      {
        $lookup: {
          from: "payments",
          localField: "_id",
          foreignField: "bookingId",
          as: "payments",
        },
      },
      {
        $unwind: "$payments",
      },
      {
        $match: {
          "payments.status": "SUCCEEDED",
          "payments.receivedAt": {
            $gte: startDate,
            $lte: now,
          },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m",
              date: "$payments.receivedAt",
              timezone: "Asia/Dhaka",
            },
          },
          totalRevenueMinor: {
            $sum: "$payments.amount.amountMinor",
          },
        },
      },
    ])
    .toArray();

  // 3. Create lookup maps
  const bookingMap = new Map(
    monthlyBookings.map((item) => [
      item._id,
      item.totalBookings,
    ]),
  );

  const revenueMap = new Map(
    monthlyRevenue.map((item) => [
      item._id,
      Number(item.totalRevenueMinor),
    ]),
  );

  // 4. Return all 12 months, including empty months
  const months = [];

  for (let i = 0; i < 12; i++) {
    const date = new Date(
      Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth() - 11 + i,
        1,
      ),
    );

    const monthKey = date.toISOString().slice(0, 7);

    months.push({
      month: monthKey,
      totalBookings: bookingMap.get(monthKey) ?? 0,
      totalRevenueMinor: revenueMap.get(monthKey) ?? 0,
    });
  }

  return months;
};

const getOperatorTopRevenueTrains = async (operatorId: string) => {
  const result = await trainCollection
    .aggregate([
      // 1. Only operator's trains
      {
        $match: {
          operatorId,
        },
      },

      // 2. Join bookings
      {
        $lookup: {
          from: "bookings",
          localField: "_id",
          foreignField: "trainId",
          as: "bookings",
        },
      },

      {
        $unwind: "$bookings",
      },

      // 3. Only confirmed bookings
      {
        $match: {
          "bookings.status": "CONFIRMED",
        },
      },

      // 4. Join payments
      {
        $lookup: {
          from: "payments",
          localField: "bookings._id",
          foreignField: "bookingId",
          as: "payments",
        },
      },

      {
        $unwind: "$payments",
      },

      // 5. Only successful payments
      {
        $match: {
          "payments.status": "SUCCEEDED",
        },
      },

      // 6. Calculate revenue per booking
      {
        $group: {
          _id: {
            trainId: "$_id",
            trainName: "$name",
            trainNumber: "$number",
            bookingId: "$bookings._id",
          },

          bookingRevenueMinor: {
            $sum: "$payments.amount.amountMinor",
          },

          quantity: {
            $first: "$bookings.quantity",
          },
        },
      },

      // 7. Group by train
      {
        $group: {
          _id: "$_id.trainId",

          trainName: {
            $first: "$_id.trainName",
          },

          trainNumber: {
            $first: "$_id.trainNumber",
          },

          totalBookings: {
            $sum: 1,
          },

          ticketsSold: {
            $sum: "$quantity",
          },

          totalRevenueMinor: {
            $sum: "$bookingRevenueMinor",
          },
        },
      },

      // 8. Highest revenue first
      {
        $sort: {
          totalRevenueMinor: -1,
        },
      },

      // 9. Only top 5
      {
        $limit: 5,
      },

      {
        $project: {
          _id: 0,
          trainId: "$_id",
          trainName: 1,
          trainNumber: 1,
          totalBookings: 1,
          ticketsSold: 1,
          totalRevenueMinor: 1,
        },
      },
    ])
    .toArray();

  return result.map((train) => ({
    ...train,
    totalRevenueMinor: Number(train.totalRevenueMinor),
  }));
};



export default {
  loadPaymentCustomer,
  startPayment,
  getMyPayments,
  verifyPayment,
  processSuccessNotification,
  processIpnNotification,
  failPayment,
  cancelPayment,
  loadAllPayments,
  getOperatorBookingSummary,
  getOperatorMonthlySummary,
  getOperatorTopRevenueTrains,
  getAdminDashboardSummary,
  getAdminMonthlySummary,
  getAdminTopRevenueTrains,
};
