export type JwtAlgorithm =
  | "EdDSA"
  | "ES256"
  | "ES512"
  | "RS256"
  | "PS256";

const SUPPORTED_JWT_ALGORITHMS: readonly JwtAlgorithm[] = [
  "EdDSA",
  "ES256",
  "ES512",
  "RS256",
  "PS256",
];

const DEFAULT_JWT_ALGORITHM: JwtAlgorithm = "EdDSA";
const DEFAULT_JWT_EXPIRATION_TIME = "15m";

export interface AuthCookieSettings {
  httpOnly: true;
  secure: boolean;
  sameSite: "none" | "lax";
}

export interface JwtConfig {
  issuer: string;
  audience: string;
  algorithm: JwtAlgorithm;
  expirationTime: string;
  jwksUrl: URL;
}

export interface EnvironmentValidationResult {
  errors: string[];
  warnings: string[];
}

export function getEnvValue(
  env: NodeJS.ProcessEnv,
  name: string,
): string | undefined {
  const value = env[name]?.trim();
  return value ? value : undefined;
}

function normalizeUrl(value: string): string {
  return value.replace(/\/+$/, "");
}

function parseAbsoluteUrl(value: string, name: string): URL {
  let url: URL;

  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} must be a valid absolute URL.`);
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`${name} must use http:// or https://.`);
  }

  return url;
}

export function requireEnv(
  name: string,
  env: NodeJS.ProcessEnv = process.env,
): string {
  const value = getEnvValue(env, name);

  if (!value) {
    throw new Error(`${name} is required.`);
  }

  return value;
}

export function requireEnvUrl(
  name: string,
  env: NodeJS.ProcessEnv = process.env,
): string {
  return normalizeUrl(
    parseAbsoluteUrl(requireEnv(name, env), name).toString(),
  );
}

export function getFrontendOrigins(
  env: NodeJS.ProcessEnv = process.env,
): string[] {
  const origins = new Set<string>();
  const configuredOrigins = getEnvValue(env, "FRONTEND_URL");

  if (configuredOrigins) {
    for (const entry of configuredOrigins.split(",")) {
      const value = entry.trim();
      if (!value) continue;
      origins.add(parseAbsoluteUrl(value, "FRONTEND_URL").origin);
    }
  }

  const webUrl = getEnvValue(env, "WEB_URL");
  if (webUrl) {
    origins.add(parseAbsoluteUrl(webUrl, "WEB_URL").origin);
  }

  if (origins.size === 0) {
    throw new Error(
      "FRONTEND_URL (or WEB_URL) is required for CORS and Better Auth trusted origins.",
    );
  }

  return [...origins];
}

export function getAuthCookieSettings(
  env: NodeJS.ProcessEnv = process.env,
): AuthCookieSettings {
  const baseUrl = requireEnvUrl("BETTER_AUTH_URL", env);
  const secure = new URL(baseUrl).protocol === "https:";

  return {
    httpOnly: true,
    secure,
    sameSite: secure ? "none" : "lax",
  };
}

export function resolveJwtConfig(
  env: NodeJS.ProcessEnv = process.env,
): JwtConfig {
  const backendUrl = requireEnvUrl("BETTER_AUTH_URL", env);

  const configuredIssuer = getEnvValue(env, "JWT_ISSUER");
  const issuer = configuredIssuer
    ? normalizeUrl(parseAbsoluteUrl(configuredIssuer, "JWT_ISSUER").toString())
    : backendUrl;

  const audience = getEnvValue(env, "JWT_AUDIENCE") ?? issuer;
  const configuredAlgorithm =
    getEnvValue(env, "JWT_ALGORITHM") ?? DEFAULT_JWT_ALGORITHM;

  if (
    !SUPPORTED_JWT_ALGORITHMS.includes(configuredAlgorithm as JwtAlgorithm)
  ) {
    throw new Error(
      `JWT_ALGORITHM must be one of: ${SUPPORTED_JWT_ALGORITHMS.join(", ")}.`,
    );
  }

  const configuredJwksUrl = getEnvValue(env, "JWKS_URL");
  const jwksUrl = configuredJwksUrl
    ? parseAbsoluteUrl(configuredJwksUrl, "JWKS_URL")
    : new URL("/api/auth/jwks", backendUrl);

  return {
    issuer,
    audience,
    algorithm: configuredAlgorithm as JwtAlgorithm,
    expirationTime:
      getEnvValue(env, "JWT_EXPIRATION_TIME") ??
      DEFAULT_JWT_EXPIRATION_TIME,
    jwksUrl,
  };
}

export function isSslCommerzLive(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return (
    getEnvValue(env, "SSLCOMMERZ_STORE_IS_LIVE")?.toLowerCase() === "true"
  );
}

export function validateEnvironment(
  env: NodeJS.ProcessEnv = process.env,
): EnvironmentValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const production = env.NODE_ENV === "production" || env.VERCEL === "1";

  const requireValue = (name: string) => {
    if (!getEnvValue(env, name)) {
      errors.push(`${name} is required.`);
    }
  };

  const validateUrlValue = (
    name: string,
    value: string | undefined,
    options: { required?: boolean; requireHttpsInProduction?: boolean } = {},
  ) => {
    if (!value) {
      if (options.required) errors.push(`${name} is required.`);
      return;
    }

    try {
      const url = parseAbsoluteUrl(value, name);
      if (
        options.requireHttpsInProduction &&
        production &&
        url.protocol !== "https:"
      ) {
        errors.push(`${name} must use https in production.`);
      }
    } catch (error) {
      errors.push(
        error instanceof Error
          ? error.message
          : `${name} must be a valid absolute URL.`,
      );
    }
  };

  requireValue("BETTER_AUTH_SECRET");

  validateUrlValue("BETTER_AUTH_URL", getEnvValue(env, "BETTER_AUTH_URL"), {
    required: true,
    requireHttpsInProduction: true,
  });
  validateUrlValue("WEB_URL", getEnvValue(env, "WEB_URL"), {
    required: true,
    requireHttpsInProduction: true,
  });
  validateUrlValue("API_BASE_URL", getEnvValue(env, "API_BASE_URL"), {
    required: true,
    requireHttpsInProduction: true,
  });

  const frontendUrl = getEnvValue(env, "FRONTEND_URL");
  if (!frontendUrl && !getEnvValue(env, "WEB_URL")) {
    errors.push("FRONTEND_URL or WEB_URL is required.");
  }
  if (frontendUrl) {
    for (const entry of frontendUrl.split(",")) {
      const value = entry.trim();
      if (value) {
        validateUrlValue("FRONTEND_URL", value, {
          requireHttpsInProduction: true,
        });
      }
    }
  }

  validateUrlValue("JWT_ISSUER", getEnvValue(env, "JWT_ISSUER"), {
    requireHttpsInProduction: true,
  });
  validateUrlValue("JWKS_URL", getEnvValue(env, "JWKS_URL"), {
    requireHttpsInProduction: true,
  });

  const configuredAlgorithm = getEnvValue(env, "JWT_ALGORITHM");
  if (
    configuredAlgorithm &&
    !SUPPORTED_JWT_ALGORITHMS.includes(configuredAlgorithm as JwtAlgorithm)
  ) {
    errors.push(
      `JWT_ALGORITHM must be one of: ${SUPPORTED_JWT_ALGORITHMS.join(", ")}.`,
    );
  }

  const mongoUri =
    getEnvValue(env, "MONGODB_URI") ?? getEnvValue(env, "DATABASE_URL");
  if (mongoUri) {
    if (!/^mongodb(\+srv)?:\/\//i.test(mongoUri)) {
      errors.push(
        "MONGODB_URI (or DATABASE_URL) must use mongodb:// or mongodb+srv://.",
      );
    }
  } else if (
    !getEnvValue(env, "DB_USER") ||
    !getEnvValue(env, "DB_PASSWORD")
  ) {
    errors.push(
      "Set MONGODB_URI (or DATABASE_URL), or both DB_USER and DB_PASSWORD.",
    );
  }

  requireValue("SSLCOMMERZ_STORE_ID");
  requireValue("SSLCOMMERZ_STORE_PASSWORD");

  const sslCommerzLive = getEnvValue(env, "SSLCOMMERZ_STORE_IS_LIVE");
  if (
    !sslCommerzLive ||
    (sslCommerzLive.toLowerCase() !== "true" &&
      sslCommerzLive.toLowerCase() !== "false")
  ) {
    errors.push(
      "SSLCOMMERZ_STORE_IS_LIVE must be set to either true or false.",
    );
  }

  if (!getEnvValue(env, "GEMINI_API_KEY")) {
    warnings.push(
      "GEMINI_API_KEY is not set; the AI chat endpoint will be unavailable.",
    );
  }

  return { errors, warnings };
}
