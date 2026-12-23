import assert from "node:assert/strict";
import { test } from "node:test";

import { resolvePaymentResultScreen } from "./payment-outcome.ts";

test("shows the confirmed screen only for a SUCCEEDED payment on a CONFIRMED booking", () => {
  assert.equal(
    resolvePaymentResultScreen({
      status: "SUCCEEDED",
      bookingStatus: "CONFIRMED",
    }),
    "CONFIRMED",
  );
});

test("shows the refund notice outcome for a SUCCEEDED payment on a PAID_UNCONFIRMED booking", () => {
  assert.equal(
    resolvePaymentResultScreen({
      status: "SUCCEEDED",
      bookingStatus: "PAID_UNCONFIRMED",
    }),
    "PAID_UNCONFIRMED",
  );
});

test("never shows the confirmed screen for non-CONFIRMED booking states", () => {
  for (const bookingStatus of [
    "PENDING_PAYMENT",
    "CANCELLED",
    "EXPIRED",
    "PAID_UNCONFIRMED",
    "UNKNOWN",
    null,
  ]) {
    const screen = resolvePaymentResultScreen({
      status: "SUCCEEDED",
      bookingStatus,
    });

    assert.notEqual(screen, "CONFIRMED", `bookingStatus=${bookingStatus}`);
  }
});

test("never shows the confirmed screen when the payment did not succeed", () => {
  for (const status of ["PENDING", "FAILED", "CANCELLED", "EXPIRED"]) {
    assert.equal(
      resolvePaymentResultScreen({
        status,
        bookingStatus: "CONFIRMED",
      }),
      "NOT_CONFIRMED",
      `status=${status}`,
    );
  }
});
