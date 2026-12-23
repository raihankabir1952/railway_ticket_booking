export type PaymentResultScreen =
  | "CONFIRMED"
  | "PAID_UNCONFIRMED"
  | "NOT_CONFIRMED";

export interface PaymentResultInput {
  status: string;
  bookingStatus: string | null;
}

// Only a provider-successful payment attached to a CONFIRMED booking may show
// the normal confirmed-booking screen. Every other combination stays on a
// non-confirmed outcome screen.
export function resolvePaymentResultScreen(
  payment: PaymentResultInput,
): PaymentResultScreen {
  if (payment.status !== "SUCCEEDED") {
    return "NOT_CONFIRMED";
  }

  if (payment.bookingStatus === "CONFIRMED") {
    return "CONFIRMED";
  }

  if (payment.bookingStatus === "PAID_UNCONFIRMED") {
    return "PAID_UNCONFIRMED";
  }

  return "NOT_CONFIRMED";
}
