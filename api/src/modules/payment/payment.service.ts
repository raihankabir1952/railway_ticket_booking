
import { ObjectId, Long } from "mongodb";
import { randomBytes } from "node:crypto";
import SSLCommerzPayment from "sslcommerz-lts";
import { client } from "../../config/db.ts"
import { trainCollection } from "../train/train.model.ts";

import { bookingCollection } from "../booking/booking.model.ts";
import {
  paymentsCollection,
  type Payment,
} from "./payment.model.ts";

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
    const sslcz = new SSLCommerzPayment(
      process.env.SSLCOMMERZ_STORE_ID!,
      process.env.SSLCOMMERZ_STORE_PASSWORD!,
      process.env.SSLCOMMERZ_STORE_IS_LIVE === "true",
    );

    console.log("SSLCommerz customer field check:", {
      cus_name: Boolean(customer.name?.trim()),
      cus_email: Boolean(customer.email?.trim()),
      cus_phone: Boolean(customer.phoneNumber?.trim()),
      cus_country: "Bangladesh",
    });

    const apiResponse = await sslcz.init({
      total_amount: totalAmount.toFixed(2),
      currency: "BDT",
      tran_id: transactionId,

      success_url: `${process.env.API_BASE_URL}/api/v1/payments/success`,
      fail_url: `${process.env.API_BASE_URL}/api/v1/payments/fail`,
      cancel_url: `${process.env.API_BASE_URL}/api/v1/payments/cancel`,
      ipn_url: `${process.env.API_BASE_URL}/api/v1/payments/ipn`,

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


const getMyPayments = async (passengerId: string) => {
  // 1. Find passenger bookings
  const bookings = await bookingCollection
    .find({ passengerId })
    .sort({ createdAt: -1 })
    .toArray()

  if (bookings.length === 0) return []

  // 2. Find payments of those bookings
  const bookingIds = bookings.map((booking) => booking._id)

  const payments = await paymentsCollection
    .find({ bookingId: { $in: bookingIds } })
    .sort({ createdAt: -1 })
    .toArray()

  // 3. Find related trains
  const trainIds = [...new Set(bookings.map((booking) => booking.trainId))]

  const trains = await trainCollection
    .find({ _id: { $in: trainIds } })
    .toArray()

  // 4. Create lookup maps
  const bookingMap = new Map(
    bookings.map((booking) => [booking._id.toString(), booking]),
  )

  const trainMap = new Map(
    trains.map((train) => [train._id.toString(), train]),
  )

  // 5. Return payment history
  return payments.map((payment) => {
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
      amountMinor: Number(payment.amount.amountMinor),
      currency: payment.amount.currency,
      provider: payment.provider,
      status: payment.status,
      paymentDate: payment.createdAt,
    }
  })
}



interface VerifyPaymentInput {
  valId: string;
  transactionId: string;
}

interface FailPaymentInput {
  transactionId: string;
}

interface CancelPaymentInput {
  transactionId: string;
}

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

  // 2. Check current payment status
  if (payment.status !== "PENDING") {
    return { status: "payment-not-pending" as const };
  }

  // 3. Validate transaction with SSLCommerz
  const sslcz = new SSLCommerzPayment(
    process.env.SSLCOMMERZ_STORE_ID!,
    process.env.SSLCOMMERZ_STORE_PASSWORD!,
    process.env.SSLCOMMERZ_STORE_IS_LIVE === "true",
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


  // 9. Confirm booking and payment together
  const session = client.startSession();

  let result:
    | "confirmed"
    | "booking-expired"
    | "booking-not-pending"
    | "payment-not-pending" = "confirmed";

  try {
    await session.withTransaction(async () => {
      const currentPayment = await paymentsCollection.findOne(
        {
          _id: payment._id,
          status: "PENDING",
        },
        { session },
      );

      if (!currentPayment) {
        result = "payment-not-pending";
        return;
      }

      const booking = await bookingCollection.findOne(
        { _id: payment.bookingId },
        { session },
      );

      if (!booking || booking.status !== "PENDING_PAYMENT") {
        result = "booking-not-pending";
        return;
      }

      const now = new Date();

      if (booking.expiresAt <= now) {
        await bookingCollection.updateOne(
          {
            _id: booking._id,
            status: "PENDING_PAYMENT",
          },
          {
            $set: {
              status: "EXPIRED",
              updatedAt: now,
            },
          },
          { session },
        );

        result = "booking-expired";
        return;
      }

      const bookingUpdate = await bookingCollection.updateOne(
        {
          _id: booking._id,
          status: "PENDING_PAYMENT",
        },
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
        {
          _id: currentPayment._id,
          status: "PENDING",
        },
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
    });

  } finally {
    await session.endSession();
  }

  if (result !== "confirmed") {
    return {
      status: result as
        | "booking-expired"
        | "booking-not-pending"
        | "payment-not-pending"
    };
  }

  return {
    status: "verified" as const,
    paymentId: payment._id,
    bookingId: payment.bookingId,
  };
};

//Fail Payment
const failPayment = async (input: FailPaymentInput) => {
  const { transactionId } = input;

  // 1. Find payment using transaction ID
  const payment = await paymentsCollection.findOne({
    providerTransactionId: transactionId,
    provider: "SSLCOMMERZ",
  });

  if (!payment) {
    return { status: "payment-not-found" as const };
  }

  // 2. Check current payment status
  if (payment.status !== "PENDING") {
    return { status: "payment-not-pending" as const };
  }

  // 3. Update payment status to FAILED
  const now = new Date();

  const result = await paymentsCollection.updateOne(
    {
      _id: payment._id,
      status: "PENDING",
    },
    {
      $set: {
        status: "FAILED",
        updatedAt: now,
      },
    },
  );

  if (result.modifiedCount !== 1) {
    return { status: "payment-not-pending" as const };
  }

  return {
    status: "failed" as const,
    paymentId: payment._id,
    bookingId: payment.bookingId,
  };
};

// Cancel Payment
const cancelPayment = async (input: CancelPaymentInput) => {
  const { transactionId } = input;

  // 1. Find payment using transaction ID
  const payment = await paymentsCollection.findOne({
    providerTransactionId: transactionId,
    provider: "SSLCOMMERZ",
  });

  if (!payment) {
    return { status: "payment-not-found" as const };
  }

  // 2. Check current payment status
  if (payment.status !== "PENDING") {
    return { status: "payment-not-pending" as const };
  }

  // 3. Update payment status to CANCELLED
  const now = new Date();

  const result = await paymentsCollection.updateOne(
    {
      _id: payment._id,
      status: "PENDING",
    },
    {
      $set: {
        status: "CANCELLED",
        updatedAt: now,
      },
    },
  );

  if (result.modifiedCount !== 1) {
    return { status: "payment-not-pending" as const };
  }

  return {
    status: "cancelled" as const,
    paymentId: payment._id,
    bookingId: payment.bookingId,
  };
};


const loadAllPayments = async () => {
  return paymentsCollection.find().toArray();
};
const getOperatorBookingSummary = async (operatorId: string) => {
  // Find operator's trains
  const trains = await trainCollection
    .find({ operatorId }, { projection: { _id: 1 } })
    .toArray();

  const trainIds = trains.map((train) => train._id);

  if (trainIds.length === 0) {
    return {
      totalBookings: 0,
      confirmedBookings: 0,
      pendingPayments: 0,
      totalRevenueMinor: 0,
    };
  }

  // Find bookings of operator's trains
  const bookings = await bookingCollection
    .find({ trainId: { $in: trainIds } })
    .toArray();

  const confirmedBookings = bookings.filter(
    (booking) => booking.status === "CONFIRMED",
  );

  const pendingPayments = await paymentsCollection.countDocuments({
    bookingId: { $in: bookings.map((booking) => booking._id) },
    status: "PENDING",
  });

  // Calculate successful payment revenue
  const successfulPayments = await paymentsCollection
    .find({
      bookingId: {
        $in: confirmedBookings.map((booking) => booking._id),
      },
      status: "SUCCEEDED",
    })
    .toArray();

  const totalRevenueMinor = successfulPayments.reduce(
    (total, payment) =>
      total + Number(payment.amount.amountMinor),
    0,
  );

  return {
    totalBookings: bookings.length,
    confirmedBookings: confirmedBookings.length,
    pendingPayments,
    totalRevenueMinor,
  };
};

export default {
  startPayment,
  getMyPayments,
  verifyPayment,
  failPayment,
  cancelPayment,
  loadAllPayments,
  getOperatorBookingSummary,
  
};
