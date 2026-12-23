import { ObjectId } from "mongodb";

import { paymentsCollection } from "../payment/payment.model.ts";
import { trainCollection, type Train } from "../train/train.model.ts";
import { userCollection } from "../users/user.model.ts";
import { bookingCollection, type Booking } from "./booking.model.ts";
import { renderTicketPdf } from "./ticket.pdf.ts";

export interface BookingTicket {
  bookingId: string;
  bookingReference: string;
  bookingStatus: "CONFIRMED";
  trainNumber: string;
  trainName: string;
  fromStation: string;
  toStation: string;
  journeyDate: string;
  departureTime: string | null;
  arrivalTime: string | null;
  quantity: number;
  coachLabel: string | null;
  passengerName: string;
  passengerEmail: string;
  totalFareMinor: number;
  currency: string;
  paymentStatus: "SUCCEEDED";
  transactionReference: string | null;
}

export type BookingTicketErrorStatus =
  | "invalid-booking-id"
  | "not-found"
  | "not-confirmed"
  | "payment-not-successful"
  | "train-not-found"
  | "passenger-not-found";

export type BookingTicketResult =
  | { status: "success"; ticket: BookingTicket }
  | { status: BookingTicketErrorStatus };

export type TicketDownloadResult =
  | { status: "success"; filename: string; pdf: Buffer }
  | { status: BookingTicketErrorStatus };

const BOOKING_ID_PATTERN = /^[a-f\d]{24}$/i;

function normalizeTime(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Resolves the boarding departure and destination arrival from the stored
 * route when available, falling back to the train-level schedule for legacy
 * bookings that were created before route data existed.
 */
function resolveJourneyTimes(
  train: Train,
  booking: Booking,
): { departureTime: string | null; arrivalTime: string | null } {
  if (train.route?.length) {
    const boardingStop = train.route[booking.fromStopIndex];
    const destinationStop = train.route[booking.toStopIndex];

    return {
      departureTime: normalizeTime(boardingStop?.departureTime),
      arrivalTime: normalizeTime(destinationStop?.arrivalTime),
    };
  }

  return {
    departureTime: normalizeTime(train.departureTime),
    arrivalTime: normalizeTime(train.arrivalTime),
  };
}

export function buildTicketFilename(bookingReference: string): string {
  return `Railway-Express-Ticket-${bookingReference}.pdf`;
}

/**
 * Loads a passenger's own confirmed and successfully paid booking and maps
 * it to the data required for the e-ticket PDF. Ownership is enforced in the
 * booking lookup so another passenger's booking is indistinguishable from a
 * missing one.
 */
const getBookingTicket = async (
  bookingId: string,
  passengerId: string,
): Promise<BookingTicketResult> => {
  if (!BOOKING_ID_PATTERN.test(bookingId) || !passengerId) {
    return { status: "invalid-booking-id" };
  }

  const booking = await bookingCollection.findOne({
    _id: new ObjectId(bookingId),
    passengerId,
  });

  if (!booking) {
    return { status: "not-found" };
  }

  if (booking.status !== "CONFIRMED") {
    return { status: "not-confirmed" };
  }

  // Only the latest payment decides whether the booking is currently paid,
  // matching the passenger booking history behaviour.
  const latestPayments = await paymentsCollection
    .find({ bookingId: booking._id })
    .sort({ createdAt: -1, _id: -1 })
    .limit(1)
    .toArray();

  const payment = latestPayments[0];

  if (!payment || payment.status !== "SUCCEEDED") {
    return { status: "payment-not-successful" };
  }

  const [train, passenger] = await Promise.all([
    trainCollection.findOne({ _id: booking.trainId }),
    ObjectId.isValid(booking.passengerId)
      ? userCollection.findOne({ _id: new ObjectId(booking.passengerId) })
      : Promise.resolve(null),
  ]);

  if (!train) {
    return { status: "train-not-found" };
  }

  if (!passenger) {
    return { status: "passenger-not-found" };
  }

  const { departureTime, arrivalTime } = resolveJourneyTimes(train, booking);
  const transactionReference = payment.providerTransactionId?.trim() || null;

  return {
    status: "success",
    ticket: {
      bookingId: booking._id.toHexString(),
      bookingReference: booking._id.toHexString(),
      bookingStatus: "CONFIRMED",
      trainNumber: train.number,
      trainName: train.name,
      fromStation: booking.fromStationName,
      toStation: booking.toStationName,
      journeyDate: booking.journeyDate,
      departureTime,
      arrivalTime,
      quantity: booking.quantity,
      coachLabel: booking.coachLabel ?? null,
      passengerName: passenger.name,
      passengerEmail: passenger.email,
      totalFareMinor: Number(payment.amount.amountMinor),
      currency: payment.amount.currency,
      paymentStatus: "SUCCEEDED",
      transactionReference,
    },
  };
};

const generateTicketDownload = async (
  bookingId: string,
  passengerId: string,
  generatedAt: Date = new Date(),
): Promise<TicketDownloadResult> => {
  const result = await getBookingTicket(bookingId, passengerId);

  if (result.status !== "success") {
    return result;
  }

  const pdf = await renderTicketPdf(result.ticket, { generatedAt });

  return {
    status: "success",
    filename: buildTicketFilename(result.ticket.bookingReference),
    pdf,
  };
};

export default {
  getBookingTicket,
  generateTicketDownload,
  buildTicketFilename,
};
