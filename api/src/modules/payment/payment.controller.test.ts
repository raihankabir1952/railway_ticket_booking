import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { ObjectId } from "mongodb";
import type { Request, Response } from "express";

import paymentController from "./payment.controller.ts";
import paymentService from "./payment.service.ts";

const paymentId = new ObjectId("691f1c2a4f8e5b00123456b1");
const bookingId = new ObjectId("691f1c2a4f8e5b00123456aa");
const validationId = "VAL-123";
const transactionId = "RAIL123456789";
const webUrl = "https://web.example.test";

type VerifyPaymentResult = Awaited<
  ReturnType<typeof paymentService.verifyPayment>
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

function mockVerifyResult(
  t: TestContext,
  result: VerifyPaymentResult,
) {
  return t.mock.method(
    paymentService,
    "verifyPayment",
    async () => result,
  );
}

test("success callback redirects a CONFIRMED outcome with only paymentId", async (t) => {
  setWebUrl(t);
  const verify = mockVerifyResult(t, {
    status: "verified",
    outcome: "CONFIRMED",
    duplicate: false,
    paymentId,
    bookingId,
  });
  const res = makeResponse();

  await paymentController.successCallback(
    makeRequest({ val_id: validationId, tran_id: transactionId }),
    res as unknown as Response,
  );

  assert.equal(
    res.redirectUrl,
    `${webUrl}/payment/success?paymentId=${paymentId.toString()}`,
  );
  assert.equal(res.redirectUrl?.includes("bookingId"), false);
  assert.equal(res.body, undefined);
  assert.equal(verify.mock.callCount(), 1);
  assert.deepEqual(verify.mock.calls[0]?.arguments[0], {
    valId: validationId,
    transactionId,
  });
});

test("success callback redirects a PAID_UNCONFIRMED outcome to the outcome page without exposing bookingId", async (t) => {
  setWebUrl(t);
  mockVerifyResult(t, {
    status: "verified",
    outcome: "PAID_UNCONFIRMED",
    duplicate: false,
    paymentId,
    bookingId,
    notice: "Ticket is not available anymore. Your money will be refunded in 48 hours.",
  });
  const res = makeResponse();

  await paymentController.successCallback(
    makeRequest({ val_id: validationId, tran_id: transactionId }),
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
  mockVerifyResult(t, {
    status: "verified",
    outcome: "NO_OP",
    duplicate: true,
    paymentId,
    bookingId,
  });
  const res = makeResponse();

  await paymentController.successCallback(
    makeRequest({ val_id: validationId, tran_id: transactionId }),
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
  mockVerifyResult(t, { status: "validation-failed" });
  const res = makeResponse();

  await paymentController.successCallback(
    makeRequest({ val_id: validationId, tran_id: transactionId }),
    res as unknown as Response,
  );

  assert.equal(res.redirectUrl, undefined);
  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.body, {
    message: "Payment verification failed.",
  });
});

test("success callback rejects missing callback fields before verification", async (t) => {
  const verify = t.mock.method(
    paymentService,
    "verifyPayment",
    async () => {
      throw new Error("verifyPayment should not run.");
    },
  );
  const res = makeResponse();

  await paymentController.successCallback(
    makeRequest({}),
    res as unknown as Response,
  );

  assert.equal(verify.mock.callCount(), 0);
  assert.equal(res.statusCode, 400);
  assert.equal(res.redirectUrl, undefined);
});
