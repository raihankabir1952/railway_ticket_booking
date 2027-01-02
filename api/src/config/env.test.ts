import assert from "node:assert/strict";
import { test } from "node:test";

import {
  getAuthCookieSettings,
  getFrontendOrigins,
  isSslCommerzLive,
  resolveJwtConfig,
  validateEnvironment,
} from "./env.ts";

const localEnv: NodeJS.ProcessEnv = {
  BETTER_AUTH_SECRET: "local-test-secret",
  BETTER_AUTH_URL: "http://localhost:5000",
  FRONTEND_URL: "http://localhost:3000",
  WEB_URL: "http://localhost:3000",
  API_BASE_URL: "http://localhost:5000",
  DB_USER: "local-user",
  DB_PASSWORD: "local-password",
  SSLCOMMERZ_STORE_ID: "local-store",
  SSLCOMMERZ_STORE_PASSWORD: "local-store-password",
  SSLCOMMERZ_STORE_IS_LIVE: "false",
  GEMINI_API_KEY: "local-gemini-key",
};

const productionEnv: NodeJS.ProcessEnv = {
  NODE_ENV: "production",
  VERCEL: "1",
  BETTER_AUTH_SECRET: "production-test-secret",
  BETTER_AUTH_URL: "https://api.example.test",
  FRONTEND_URL: "https://web.example.test",
  WEB_URL: "https://web.example.test",
  API_BASE_URL: "https://api.example.test",
  MONGODB_URI: "mongodb+srv://user:pass@cluster.example.test/railwayDB",
  SSLCOMMERZ_STORE_ID: "production-store",
  SSLCOMMERZ_STORE_PASSWORD: "production-store-password",
  SSLCOMMERZ_STORE_IS_LIVE: "true",
  GEMINI_API_KEY: "production-gemini-key",
};

test("resolveJwtConfig derives local defaults from BETTER_AUTH_URL", () => {
  const config = resolveJwtConfig(localEnv);

  assert.equal(config.issuer, "http://localhost:5000");
  assert.equal(config.audience, "http://localhost:5000");
  assert.equal(config.algorithm, "EdDSA");
  assert.equal(config.expirationTime, "15m");
  assert.equal(config.jwksUrl.href, "http://localhost:5000/api/auth/jwks");
});

test("resolveJwtConfig uses production environment URLs and overrides", () => {
  const productionConfig = resolveJwtConfig(productionEnv);

  assert.equal(productionConfig.issuer, "https://api.example.test");
  assert.equal(productionConfig.audience, "https://api.example.test");
  assert.equal(productionConfig.algorithm, "EdDSA");
  assert.equal(productionConfig.expirationTime, "15m");
  assert.equal(
    productionConfig.jwksUrl.href,
    "https://api.example.test/api/auth/jwks",
  );

  const overridden = resolveJwtConfig({
    ...productionEnv,
    JWT_ISSUER: "https://issuer.example.test/",
    JWT_AUDIENCE: "railway-web",
    JWT_ALGORITHM: "ES256",
    JWT_EXPIRATION_TIME: "30m",
    JWKS_URL: "https://keys.example.test/jwks.json",
  });

  assert.equal(overridden.issuer, "https://issuer.example.test");
  assert.equal(overridden.audience, "railway-web");
  assert.equal(overridden.algorithm, "ES256");
  assert.equal(overridden.expirationTime, "30m");
  assert.equal(overridden.jwksUrl.href, "https://keys.example.test/jwks.json");
});

test("getAuthCookieSettings uses HTTP-safe cookies locally and secure cookies in production", () => {
  assert.deepEqual(getAuthCookieSettings(localEnv), {
    httpOnly: true,
    secure: false,
    sameSite: "lax",
  });

  assert.deepEqual(getAuthCookieSettings(productionEnv), {
    httpOnly: true,
    secure: true,
    sameSite: "none",
  });
});

test("getFrontendOrigins accepts comma-separated origins and falls back to WEB_URL", () => {
  assert.deepEqual(
    getFrontendOrigins({
      FRONTEND_URL: "http://localhost:3000, https://preview.example.test/",
      WEB_URL: "http://localhost:3000",
    }),
    ["http://localhost:3000", "https://preview.example.test"],
  );

  assert.deepEqual(
    getFrontendOrigins({ WEB_URL: "https://web.example.test/" }),
    ["https://web.example.test"],
  );

  assert.throws(() => getFrontendOrigins({}), /FRONTEND_URL/);
  assert.throws(
    () => getFrontendOrigins({ FRONTEND_URL: "not-a-url" }),
    /FRONTEND_URL/,
  );
});

test("isSslCommerzLive only enables live mode for a truthy env value", () => {
  assert.equal(isSslCommerzLive({ SSLCOMMERZ_STORE_IS_LIVE: "false" }), false);
  assert.equal(isSslCommerzLive({ SSLCOMMERZ_STORE_IS_LIVE: "true" }), true);
  assert.equal(isSslCommerzLive({ SSLCOMMERZ_STORE_IS_LIVE: " TRUE " }), true);
  assert.equal(isSslCommerzLive({}), false);
});

test("validateEnvironment accepts valid local and production configurations", () => {
  const local = validateEnvironment(localEnv);
  assert.deepEqual(local.errors, []);
  assert.deepEqual(local.warnings, []);

  const production = validateEnvironment(productionEnv);
  assert.deepEqual(production.errors, []);
  assert.deepEqual(production.warnings, []);
});

test("validateEnvironment reports production configuration problems", () => {
  const result = validateEnvironment({
    ...productionEnv,
    BETTER_AUTH_SECRET: "",
    BETTER_AUTH_URL: "http://api.example.test",
    WEB_URL: "http://web.example.test",
    API_BASE_URL: "http://api.example.test",
    FRONTEND_URL: "http://web.example.test",
    JWT_ALGORITHM: "HS256",
    MONGODB_URI: "postgres://invalid",
    SSLCOMMERZ_STORE_IS_LIVE: "maybe",
    GEMINI_API_KEY: "",
    JWT_ISSUER: "http://issuer.example.test",
    JWKS_URL: "http://keys.example.test/jwks.json",
  });

  assert.equal(
    result.errors.some((error) => error.includes("BETTER_AUTH_SECRET")),
    true,
  );
  for (const name of [
    "BETTER_AUTH_URL",
    "WEB_URL",
    "API_BASE_URL",
    "FRONTEND_URL",
    "JWT_ISSUER",
    "JWKS_URL",
  ]) {
    assert.equal(
      result.errors.some(
        (error) => error.includes(name) && error.includes("https"),
      ),
      true,
      `${name} should require https in production`,
    );
  }
  assert.equal(
    result.errors.some((error) => error.includes("JWT_ALGORITHM")),
    true,
  );
  assert.equal(
    result.errors.some((error) => error.includes("MONGODB_URI")),
    true,
  );
  assert.equal(
    result.errors.some((error) => error.includes("SSLCOMMERZ_STORE_IS_LIVE")),
    true,
  );
  assert.equal(
    result.warnings.some((warning) => warning.includes("GEMINI_API_KEY")),
    true,
  );
  assert.equal(
    result.errors.some((error) => error.includes("production-test-secret")),
    false,
  );
});

test("validateEnvironment requires database credentials and SSLCommerz credentials", () => {
  const { DB_USER, DB_PASSWORD, ...withoutDb } = localEnv;
  void DB_USER;
  void DB_PASSWORD;
  const result = validateEnvironment({
    ...withoutDb,
    SSLCOMMERZ_STORE_ID: "",
    SSLCOMMERZ_STORE_PASSWORD: "",
    SSLCOMMERZ_STORE_IS_LIVE: "",
  });

  assert.equal(
    result.errors.some((error) => error.includes("DB_USER")),
    true,
  );
  assert.equal(
    result.errors.some((error) => error.includes("SSLCOMMERZ_STORE_ID")),
    true,
  );
  assert.equal(
    result.errors.some((error) => error.includes("SSLCOMMERZ_STORE_PASSWORD")),
    true,
  );
  assert.equal(
    result.errors.some((error) => error.includes("SSLCOMMERZ_STORE_IS_LIVE")),
    true,
  );
});
