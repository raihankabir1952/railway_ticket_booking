import { createHash, timingSafeEqual } from "node:crypto";

export type ProviderPayload = Record<string, unknown>;

export interface VerifiedSslCommerzNotification {
  status: string;
  transactionId: string;
  validationId: string | null;
  amountMinor: number | null;
  currency: string | null;
}

export type VerifySslCommerzNotificationResult =
  | { status: "verified"; notification: VerifiedSslCommerzNotification }
  | { status: "invalid-payload" }
  | { status: "verification-failed" };

const SUCCESS_STATUSES = new Set(["VALID", "VALIDATED"]);
const TERMINAL_FAILURE_STATUSES = new Set(["FAILED", "CANCELLED"]);

const getPayloadString = (
  payload: ProviderPayload,
  key: string,
): string | null => {
  const value = payload[key];
  return typeof value === "string" ? value : null;
};

const hashHex = (algorithm: "md5" | "sha256", value: string) =>
  createHash(algorithm).update(value, "utf8").digest("hex");

const timingSafeHexEqual = (expected: string, provided: string) => {
  if (expected.length !== provided.length) return false;

  return timingSafeEqual(
    Buffer.from(expected, "utf8"),
    Buffer.from(provided, "utf8"),
  );
};

const requiredKeysForStatus = (status: string): string[] => {
  if (SUCCESS_STATUSES.has(status)) {
    return [
      "store_id",
      "tran_id",
      "status",
      "val_id",
      "amount",
      "currency",
    ];
  }

  if (TERMINAL_FAILURE_STATUSES.has(status)) {
    return ["store_id", "tran_id", "status", "amount", "currency"];
  }

  return ["store_id", "tran_id", "status"];
};

/**
 * Verifies the SSLCommerz notification hash using the algorithm in the
 * official SSLCommerz libraries:
 *
 * 1. Take the fields listed in verify_key.
 * 2. Add store_passwd = hash(store password).
 * 3. Sort alphabetically and join as key=value&key=value.
 * 4. Hash the resulting string with the same algorithm as the signature.
 *
 * verify_sign uses MD5 and verify_sign_sha2 uses SHA-256. Either matching
 * signature is accepted. Required fields must also be covered by verify_key
 * so a provider-signed payload cannot be replayed with unsigned fields.
 */
export function verifySslCommerzSignature(
  payload: ProviderPayload,
  storeId: string,
  storePassword: string,
  requiredKeys: readonly string[] = [],
): boolean {
  if (!storeId || !storePassword) return false;

  const payloadStoreId = getPayloadString(payload, "store_id");
  if (!payloadStoreId || payloadStoreId !== storeId) return false;

  const verifyKey = getPayloadString(payload, "verify_key");
  const verifySign = getPayloadString(payload, "verify_sign");
  const verifySignSha2 = getPayloadString(payload, "verify_sign_sha2");

  if (!verifyKey || (!verifySign && !verifySignSha2)) return false;

  const keys = verifyKey.split(",").map((key) => key.trim());

  if (
    keys.length === 0 ||
    keys.some(
      (key) => !key || key.includes("=") || key.includes("&"),
    )
  ) {
    return false;
  }

  const uniqueKeys = [...new Set(keys)];
  const keySet = new Set(uniqueKeys);

  if (!requiredKeys.every((key) => keySet.has(key))) return false;

  for (const key of uniqueKeys) {
    const value = payload[key];

    if (value === undefined) continue;

    if (typeof value !== "string" && typeof value !== "number") {
      return false;
    }
  }

  for (const requiredKey of requiredKeys) {
    if (typeof payload[requiredKey] !== "string") return false;
  }

  const buildDigest = (
    algorithm: "md5" | "sha256",
    includeMissingFields: boolean,
  ) => {
    const fields = new Map<string, string>();

    for (const key of uniqueKeys) {
      const value = payload[key];

      if (value === undefined) {
        if (includeMissingFields) fields.set(key, "");
        continue;
      }

      if (typeof value !== "string" && typeof value !== "number") {
        return null;
      }

      fields.set(key, String(value));
    }

    fields.set("store_passwd", hashHex(algorithm, storePassword));

    const hashString = [...fields.keys()]
      .sort()
      .map((key) => `${key}=${fields.get(key) ?? ""}`)
      .join("&");

    return hashHex(algorithm, hashString);
  };

  const matchesSignature = (
    algorithm: "md5" | "sha256",
    provided: string,
  ) => {
    const expectedLength = algorithm === "md5" ? 32 : 64;
    const normalized = provided.trim().toLowerCase();

    if (
      normalized.length !== expectedLength ||
      !/^[0-9a-f]+$/.test(normalized)
    ) {
      return false;
    }

    // Official PHP skips missing fields; Laravel treats them as empty.
    // Try both so legitimate provider payloads verify consistently.
    for (const includeMissingFields of [true, false]) {
      const expected = buildDigest(algorithm, includeMissingFields);

      if (
        expected &&
        timingSafeHexEqual(expected, normalized)
      ) {
        return true;
      }
    }

    return false;
  };

  if (verifySign && matchesSignature("md5", verifySign)) return true;
  if (verifySignSha2 && matchesSignature("sha256", verifySignSha2)) {
    return true;
  }

  return false;
}

export function verifySslCommerzNotification(
  payload: unknown,
  credentials: { storeId: string; storePassword: string },
): VerifySslCommerzNotificationResult {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { status: "verification-failed" };
  }

  const record = payload as ProviderPayload;
  const rawStatus = getPayloadString(record, "status") ?? "";
  const requiredKeys = rawStatus
    ? requiredKeysForStatus(rawStatus)
    : ["store_id", "tran_id", "status"];

  if (
    !verifySslCommerzSignature(
      record,
      credentials.storeId,
      credentials.storePassword,
      requiredKeys,
    )
  ) {
    return { status: "verification-failed" };
  }

  if (!rawStatus) return { status: "invalid-payload" };

  const transactionId = getPayloadString(record, "tran_id") ?? "";

  if (!transactionId) return { status: "invalid-payload" };

  let validationId: string | null = null;
  let amountMinor: number | null = null;
  let currency: string | null = null;

  if (
    SUCCESS_STATUSES.has(rawStatus) ||
    TERMINAL_FAILURE_STATUSES.has(rawStatus)
  ) {
    const amountRaw = getPayloadString(record, "amount") ?? "";
    const currencyRaw = getPayloadString(record, "currency") ?? "";

    if (!amountRaw || !currencyRaw) {
      return { status: "invalid-payload" };
    }

    const amount = Number(amountRaw);

    if (!Number.isFinite(amount) || amount <= 0) {
      return { status: "invalid-payload" };
    }

    amountMinor = Math.round(amount * 100);
    currency = currencyRaw;
  }

  if (SUCCESS_STATUSES.has(rawStatus)) {
    const valId = getPayloadString(record, "val_id") ?? "";

    if (!valId) return { status: "invalid-payload" };

    validationId = valId;
  }

  return {
    status: "verified",
    notification: {
      status: rawStatus,
      transactionId,
      validationId,
      amountMinor,
      currency,
    },
  };
}
