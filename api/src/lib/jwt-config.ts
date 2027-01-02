import { resolveJwtConfig } from "../config/env.ts";

const config = resolveJwtConfig(process.env);

export const JWT_ISSUER = config.issuer;
export const JWT_AUDIENCE = config.audience;
export const JWT_ALGORITHM = config.algorithm;
export const JWT_EXPIRATION_TIME = config.expirationTime;
export const JWKS_URL = config.jwksUrl;
