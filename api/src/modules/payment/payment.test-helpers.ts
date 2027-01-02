import { createHash } from "node:crypto";
import type { TestContext } from "node:test";

export const testSslCommerzStoreId = "testbox";
export const testSslCommerzStorePassword = "test_store_password";

const standardVerifyKeys = [
  "amount",
  "bank_tran_id",
  "base_fair",
  "card_brand",
  "card_issuer",
  "card_issuer_country",
  "card_issuer_country_code",
  "card_no",
  "card_type",
  "currency",
  "currency_amount",
  "currency_rate",
  "currency_type",
  "risk_level",
  "risk_title",
  "status",
  "store_amount",
  "store_id",
  "tran_date",
  "tran_id",
  "val_id",
  "value_a",
  "value_b",
  "value_c",
  "value_d",
] as const;

const hash = (algorithm: "md5" | "sha256", value: string) =>
  createHash(algorithm).update(value, "utf8").digest("hex");

export function useTestSslCommerzCredentials(t: TestContext) {
  const previousStoreId = process.env.SSLCOMMERZ_STORE_ID;
  const previousPassword = process.env.SSLCOMMERZ_STORE_PASSWORD;

  process.env.SSLCOMMERZ_STORE_ID = testSslCommerzStoreId;
  process.env.SSLCOMMERZ_STORE_PASSWORD = testSslCommerzStorePassword;

  t.after(() => {
    if (previousStoreId === undefined) {
      delete process.env.SSLCOMMERZ_STORE_ID;
    } else {
      process.env.SSLCOMMERZ_STORE_ID = previousStoreId;
    }

    if (previousPassword === undefined) {
      delete process.env.SSLCOMMERZ_STORE_PASSWORD;
    } else {
      process.env.SSLCOMMERZ_STORE_PASSWORD = previousPassword;
    }
  });
}

export function signSslCommerzPayload(
  payload: Record<string, string> = {},
  options: {
    storeId?: string;
    storePassword?: string;
  } = {},
): Record<string, string> {
  const storeId = options.storeId ?? testSslCommerzStoreId;
  const storePassword =
    options.storePassword ?? testSslCommerzStorePassword;

  const fields: Record<string, string> = {
    amount: "250.00",
    bank_tran_id: "BANK123456",
    base_fair: "0.00",
    card_brand: "VISA",
    card_issuer: "Test Bank",
    card_issuer_country: "Bangladesh",
    card_issuer_country_code: "BD",
    card_no: "411111XXXXXX1111",
    card_type: "VISA",
    currency: "BDT",
    currency_amount: "250.00",
    currency_rate: "1.0000",
    currency_type: "BDT",
    risk_level: "0",
    risk_title: "Safe",
    status: "VALID",
    store_amount: "243.75",
    store_id: storeId,
    tran_date: "2026-12-20 10:05:00",
    tran_id: "RAIL123456789",
    val_id: "VAL-123",
    value_a: "",
    value_b: "",
    value_c: "",
    value_d: "",
    ...payload,
  };

  const buildHash = (algorithm: "md5" | "sha256") => {
    const hashFields = new Map<string, string>();

    for (const key of standardVerifyKeys) {
      hashFields.set(key, fields[key] ?? "");
    }

    hashFields.set(
      "store_passwd",
      hash(algorithm, storePassword),
    );

    const hashString = [...hashFields.keys()]
      .sort()
      .map((key) => `${key}=${hashFields.get(key) ?? ""}`)
      .join("&");

    return hash(algorithm, hashString);
  };

  return {
    ...fields,
    verify_key: standardVerifyKeys.join(","),
    verify_sign: buildHash("md5"),
    verify_sign_sha2: buildHash("sha256"),
  };
}
