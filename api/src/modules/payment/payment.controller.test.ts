import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { Long, ObjectId } from "mongodb";
import type { Request, Response } from "express";

import SSLCommerzPayment from "sslcommerz-lts";

import paymentController from "./payment.controller.ts";
import { paymentsCollection, type Payment } from "./payment.model.ts";
import paymentService from "./payment.service.ts";
import {
  signSslCommerzPayload,
  useTestSslCommerzCredentials,
} from "./payment.test-helpers.ts";

const paymentId = new ObjectId("691f1c2a4f8e5b00123456b1");
const bookingId = new ObjectId("691f1c2a4f8e5b00123456aa");
const validationId = "VAL-123";
const transactionId = "RAIL123456789";
const webUrl = "https://web.example.test";

type SuccessNotificationResult = Awaited<
  ReturnType<typeof paymentService.processSuccessNotification>
>;

type IpnNotificationResult = Awaited<
  ReturnType<typeof paymentService.processIpnNotification>
>;

function makeResponse() {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    redirectUrl: undefined as string | undefined,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    send(body: unknown) {
      this.body = body;
      return this;
    },
    redirect(url: string) {
      this.redirectUrl = url;
      return this;
    },
  };

  return res;
}

function makeRequest(body: Record<string, unknown>): Request {
  return { body } as Request;
}

function setWebUrl(t: TestContext) {
  const previous = process.env.WEB_URL;
  process.env.WEB_URL = webUrl;

  t.after(() => {
    if (previous === undefined) {
      delete process.env.WEB_URL;
    } else {
      process.env.WEB_URL = previous;
    }
  });
}

function mockSuccessNotificationResult(
  t: TestContext,
  result: SuccessNotificationResult,
) {
  return t.mock.method(
    paymentService,
    "processSuccessNotification",
    async () => result,
  );
}

function mockIpnNotificationResult(
  t: TestContext,
  result: IpnNotificationResult,
) {
  return t.mock.method(
    paymentService,
    "processIpnNotification",
    async () => result,
  );
}

function makePayment(overrides: Partial<Payment> = {}): Payment {
  return {
    _id: paymentId,
    bookingId,
    provider: "SSLCOMMERZ",
    providerTransactionId: transactionId,
    status: "PENDING",
    amount: { amountMinor: Long.fromNumber(25000), currency: "BDT" },
    createdAt: new Date("2026-12-20T10:04:00.000Z"),
    updatedAt: new Date("2026-12-20T10:04:00.000Z"),
    ...overrides,
  };
}

function mockPaymentStore(
  t: TestContext,
  payment: Payment,
  updateModified = true,
) {
  const findOne = t.mock.method(
    paymentsCollection,
    "findOne",
    async () => payment,
  );
  const updateOne = t.mock.method(
    paymentsCollection,
    "updateOne",
    async () => ({
      acknowledged: true,
      matchedCount: updateModified ? 1 : 0,
      modifiedCount: updateModified ? 1 : 0,
      upsertedCount: 0,
      upsertedId: null,
    }),
  );

  return { findOne, updateOne };
}

function successPayload() {
  return signSslCommerzPayload({
    tran_id: transactionId,
    val_id: validationId,
  });
}

test("success callback redirects a CONFIRMED outcome with only paymentId", async (t) => {
  setWebUrl(t);
  useTestSslCommerzCredentials(t);
  const processSuccess = mockSuccessNotificationResult(t, {
    status: "verified",
    outcome: "CONFIRMED",
    duplicate: false,
    paymentId,
    bookingId,
  });
  const payload = successPayload();
  const res = makeResponse();

  await paymentController.successCallback(
    makeRequest(payload),
    res as unknown as Response,
  );

  assert.equal(
    res.redirectUrl,
    `${webUrl}/payment/success?paymentId=${paymentId.toString()}`,
  );
  assert.equal(res.redirectUrl?.includes("bookingId"), false);
  assert.equal(res.body, undefined);
  assert.equal(processSuccess.mock.callCount(), 1);
  assert.deepEqual(processSuccess.mock.calls[0]?.arguments[0], payload);
});

test("success callback redirects a PAID_UNCONFIRMED outcome to the outcome page without exposing bookingId", async (t) => {
  setWebUrl(t);
  useTestSslCommerzCredentials(t);
  mockSuccessNotificationResult(t, {
    status: "verified",
    outcome: "PAID_UNCONFIRMED",
    duplicate: false,
    paymentId,
    bookingId,
    notice: "Ticket is not available anymore. Your money will be refunded in 48 hours.",
  });
  const res = makeResponse();

  await paymentController.successCallback(
    makeRequest(successPayload()),
    res as unknown as Response,
  );

  assert.equal(
    res.redirectUrl,
    `${webUrl}/payment/success?paymentId=${paymentId.toString()}`,
  );
  assert.equal(res.redirectUrl?.includes("bookingId"), false);
  assert.equal(res.redirectUrl?.includes("refunded"), false);
  assert.equal(res.body, undefined);
});

test("success callback does not redirect a NO_OP outcome to the success page", async (t) => {
  setWebUrl(t);
  useTestSslCommerzCredentials(t);
  mockSuccessNotificationResult(t, {
    status: "verified",
    outcome: "NO_OP",
    duplicate: true,
    paymentId,
    bookingId,
  });
  const res = makeResponse();

  await paymentController.successCallback(
    makeRequest(successPayload()),
    res as unknown as Response,
  );

  assert.equal(res.redirectUrl, undefined);
  assert.equal(res.statusCode, 409);
  assert.deepEqual(res.body, {
    message: "Payment is not linked to a confirmable booking.",
  });
});

test("success callback returns 400 for failed validation without redirecting", async (t) => {
  setWebUrl(t);
  useTestSslCommerzCredentials(t);
  mockSuccessNotificationResult(t, { status: "validation-failed" });
  const res = makeResponse();

  await paymentController.successCallback(
    makeRequest(successPayload()),
    res as unknown as Response,
  );

  assert.equal(res.redirectUrl, undefined);
  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.body, {
    message: "Payment verification failed.",
  });
});

test("success callback returns 401 for an invalid provider signature", async (t) => {
  setWebUrl(t);
  useTestSslCommerzCredentials(t);
  const res = makeResponse();

  await paymentController.successCallback(
    makeRequest({ ...successPayload(), amount: "1.00" }),
    res as unknown as Response,
  );

  assert.equal(res.statusCode, 401);
  assert.equal(res.redirectUrl, undefined);
  assert.deepEqual(res.body, {
    code: "PROVIDER_VERIFICATION_FAILED",
    message: "Provider verification failed.",
  });
});

test("success callback returns 401 for missing callback fields", async (t) => {
  useTestSslCommerzCredentials(t);
  const res = makeResponse();

  await paymentController.successCallback(
    makeRequest({}),
    res as unknown as Response,
  );

  assert.equal(res.statusCode, 401);
  assert.equal(res.redirectUrl, undefined);
  assert.deepEqual(res.body, {
    code: "PROVIDER_VERIFICATION_FAILED",
    message: "Provider verification failed.",
  });
});

test("fail and cancel callbacks reject unverified requests with 401 and no mutation", async (t) => {
  setWebUrl(t);
  useTestSslCommerzCredentials(t);
  const { findOne, updateOne } = mockPaymentStore(t, makePayment());

  const failRes = makeResponse();

  await paymentController.failCallback(
    makeRequest({ tran_id: transactionId }),
    failRes as unknown as Response,
  );

  assert.equal(failRes.statusCode, 401);
  assert.equal(failRes.redirectUrl, undefined);
  assert.deepEqual(failRes.body, {
    code: "PROVIDER_VERIFICATION_FAILED",
    message: "Provider verification failed.",
  });

  const cancelRes = makeResponse();

  await paymentController.cancelCallback(
    makeRequest({ tran_id: transactionId }),
    cancelRes as unknown as Response,
  );

  assert.equal(cancelRes.statusCode, 401);
  assert.equal(cancelRes.redirectUrl, undefined);
  assert.equal(findOne.mock.callCount(), 0);
  assert.equal(updateOne.mock.callCount(), 0);
});

test("fail callback redirects verified FAILED notifications and rejects the wrong status", async (t) => {
  setWebUrl(t);
  useTestSslCommerzCredentials(t);
  const { updateOne } = mockPaymentStore(t, makePayment());

  const wrongStatusRes = makeResponse();

  await paymentController.failCallback(
    makeRequest(
      signSslCommerzPayload({
        tran_id: transactionId,
        status: "CANCELLED",
      }),
    ),
    wrongStatusRes as unknown as Response,
  );

  assert.equal(wrongStatusRes.statusCode, 400);
  assert.equal(updateOne.mock.callCount(), 0);

  const res = makeResponse();

  await paymentController.failCallback(
    makeRequest(
      signSslCommerzPayload({
        tran_id: transactionId,
        status: "FAILED",
      }),
    ),
    res as unknown as Response,
  );

  assert.equal(
    res.redirectUrl,
    `${webUrl}/payment/failed?bookingId=${bookingId.toString()}&paymentId=${paymentId.toString()}`,
  );
  assert.equal(updateOne.mock.callCount(), 1);
  assert.equal(
    (updateOne.mock.calls[0]?.arguments[0] as { status?: string })?.status,
    "PENDING",
  );
});

test("fail and cancel callbacks cannot downgrade a successful payment", async (t) => {
  setWebUrl(t);
  useTestSslCommerzCredentials(t);
  const { updateOne } = mockPaymentStore(
    t,
    makePayment({
      status: "SUCCEEDED",
      providerValidationId: validationId,
    }),
  );

  const failRes = makeResponse();

  await paymentController.failCallback(
    makeRequest(
      signSslCommerzPayload({
        tran_id: transactionId,
        status: "FAILED",
      }),
    ),
    failRes as unknown as Response,
  );

  assert.equal(failRes.statusCode, 409);
  assert.equal(failRes.redirectUrl, undefined);

  const cancelRes = makeResponse();

  await paymentController.cancelCallback(
    makeRequest(
      signSslCommerzPayload({
        tran_id: transactionId,
        status: "CANCELLED",
      }),
    ),
    cancelRes as unknown as Response,
  );

  assert.equal(cancelRes.statusCode, 409);
  assert.equal(cancelRes.redirectUrl, undefined);
  assert.equal(updateOne.mock.callCount(), 0);
});

test("cancel callback redirects verified CANCELLED notifications", async (t) => {
  setWebUrl(t);
  useTestSslCommerzCredentials(t);
  const { updateOne } = mockPaymentStore(t, makePayment());
  const res = makeResponse();

  await paymentController.cancelCallback(
    makeRequest(
      signSslCommerzPayload({
        tran_id: transactionId,
        status: "CANCELLED",
      }),
    ),
    res as unknown as Response,
  );

  assert.equal(
    res.redirectUrl,
    `${webUrl}/payment/cancel?bookingId=${bookingId.toString()}&paymentId=${paymentId.toString()}`,
  );
  assert.equal(updateOne.mock.callCount(), 1);
});

test("IPN rejects unverified requests with 401 and does not process notification", async (t) => {
  useTestSslCommerzCredentials(t);
  t.mock.method(paymentsCollection, "findOne", async () => {
    throw new Error("Database should not be queried.");
  });
  const res = makeResponse();

  await paymentController.ipnCallback(
    makeRequest({
      tran_id: transactionId,
      status: "VALID",
      val_id: validationId,
      amount: "250.00",
      currency: "BDT",
    }),
    res as unknown as Response,
  );

  assert.equal(res.statusCode, 401);
  assert.deepEqual(res.body, {
    code: "PROVIDER_VERIFICATION_FAILED",
    message: "Provider verification failed.",
  });
});

test("IPN returns JSON for verified success notifications", async (t) => {
  useTestSslCommerzCredentials(t);
  const processIpn = mockIpnNotificationResult(t, {
    status: "verified",
    outcome: "CONFIRMED",
    duplicate: false,
    paymentId,
    bookingId,
  });
  const payload = successPayload();
  const res = makeResponse();

  await paymentController.ipnCallback(
    makeRequest(payload),
    res as unknown as Response,
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, {
    received: true,
    duplicate: false,
    outcome: "CONFIRMED",
  });
  assert.equal(processIpn.mock.callCount(), 1);
  assert.deepEqual(processIpn.mock.calls[0]?.arguments[0], payload);
});

test("IPN returns duplicate true for already processed success notifications", async (t) => {
  useTestSslCommerzCredentials(t);
  mockIpnNotificationResult(t, {
    status: "verified",
    outcome: "CONFIRMED",
    duplicate: true,
    paymentId,
    bookingId,
  });
  const res = makeResponse();

  await paymentController.ipnCallback(
    makeRequest(successPayload()),
    res as unknown as Response,
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, {
    received: true,
    duplicate: true,
    outcome: "CONFIRMED",
  });
});

test("IPN returns 200 NO_OP for verified failure and non-terminal statuses", async (t) => {
  useTestSslCommerzCredentials(t);
  const { updateOne } = mockPaymentStore(t, makePayment());
  const failureRes = makeResponse();

  await paymentController.ipnCallback(
    makeRequest(
      signSslCommerzPayload({
        tran_id: transactionId,
        status: "FAILED",
      }),
    ),
    failureRes as unknown as Response,
  );

  assert.equal(failureRes.statusCode, 200);
  assert.deepEqual(failureRes.body, {
    received: true,
    duplicate: false,
    outcome: "NO_OP",
  });
  assert.equal(updateOne.mock.callCount(), 1);

  const expiredRes = makeResponse();

  await paymentController.ipnCallback(
    makeRequest(
      signSslCommerzPayload({
        tran_id: transactionId,
        status: "EXPIRED",
        val_id: "",
      }),
    ),
    expiredRes as unknown as Response,
  );

  assert.equal(expiredRes.statusCode, 200);
  assert.deepEqual(expiredRes.body, {
    received: true,
    duplicate: false,
    outcome: "NO_OP",
  });
  assert.equal(updateOne.mock.callCount(), 1);
});

test("IPN returns 400 for signed amount mismatch", async (t) => {
  useTestSslCommerzCredentials(t);
  mockPaymentStore(t, makePayment());
  const res = makeResponse();

  await paymentController.ipnCallback(
    makeRequest(
      signSslCommerzPayload({
        tran_id: transactionId,
        val_id: validationId,
        amount: "1.00",
      }),
    ),
    res as unknown as Response,
  );

  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.body, {
    message: "Payment verification failed.",
  });
});

test("IPN returns 202 for risk-review validation", async (t) => {
  useTestSslCommerzCredentials(t);
  mockPaymentStore(t, makePayment());
  t.mock.method(
    SSLCommerzPayment.prototype,
    "validate",
    async () => ({
      status: "VALID",
      tran_id: transactionId,
      amount: "250.00",
      currency: "BDT",
      risk_level: "1",
    }),
  );
  const res = makeResponse();

  await paymentController.ipnCallback(
    makeRequest(successPayload()),
    res as unknown as Response,
  );

  assert.equal(res.statusCode, 202);
  assert.deepEqual(res.body, {
    message: "Payment requires manual review.",
  });
});

test("IPN returns 500 on unexpected processing failure", async (t) => {
  useTestSslCommerzCredentials(t);
  t.mock.method(paymentsCollection, "findOne", async () => {
    throw new Error("database unavailable");
  });
  const res = makeResponse();

  await paymentController.ipnCallback(
    makeRequest(successPayload()),
    res as unknown as Response,
  );

  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, {
    message: "Failed to process payment notification.",
  });
});
