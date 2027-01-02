import { fromNodeHeaders } from "better-auth/node";
import type { NextFunction, Request, Response } from "express";
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";

import {
  JWT_ALGORITHM,
  JWT_AUDIENCE,
  JWT_ISSUER,
  JWKS_URL,
} from "../lib/jwt-config.ts";
import { isUserRole, type UserRole } from "../modules/users/user.model.ts";

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
}

type JwtClaims = JWTPayload & {
  id?: unknown;
  email?: unknown;
  role?: unknown;
};

// Public keys are fetched from Better Auth's official JWKS endpoint and cached
// by jose. The private key never leaves Better Auth's encrypted JWKS storage.
const jwks = createRemoteJWKSet(JWKS_URL);

const setNoStore = (res: Response) => {
  res.set("Cache-Control", "no-store");
};

const sendUnauthorized = (res: Response, message: string) => {
  setNoStore(res);
  res.status(401).json({
    error: {
      code: "UNAUTHENTICATED",
      message,
    },
  });
};

export function extractBearerToken(
  authorization: string | string[] | undefined,
): string | null {
  if (typeof authorization !== "string") {
    return null;
  }

  const match = /^Bearer\s+([^\s]+)$/i.exec(authorization.trim());
  return match?.[1] ?? null;
}

async function verifyJwtToken(token: string): Promise<AuthenticatedUser | null> {
  try {
    const { payload } = await jwtVerify<JwtClaims>(token, jwks, {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      algorithms: [JWT_ALGORITHM],
      requiredClaims: ["exp", "iss", "aud", "sub"],
    });

    const { id, email, role, sub } = payload;

    if (
      typeof id !== "string" ||
      id.trim().length === 0 ||
      typeof sub !== "string" ||
      sub !== id ||
      typeof email !== "string" ||
      email.trim().length === 0 ||
      !isUserRole(role)
    ) {
      return null;
    }

    return { id, email, role };
  } catch (error: unknown) {
    // Never log the token or verification error details that could contain it.
    console.warn(
      "JWT verification failed:",
      error instanceof Error ? error.name : "unknown error",
    );
    return null;
  }
}

/**
 * Strict JWT authentication middleware. Requires a valid `Authorization:
 * Bearer <token>` header and never falls back to cookie sessions.
 */
export const requireJWT = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  setNoStore(res);

  const token = extractBearerToken(req.headers.authorization);
  if (!token) {
    sendUnauthorized(res, "A valid Bearer token is required.");
    return;
  }

  const user = await verifyJwtToken(token);
  if (!user) {
    sendUnauthorized(res, "Invalid or expired token.");
    return;
  }

  res.locals.authUser = user satisfies AuthenticatedUser;
  next();
};

type SessionLookupResult =
  | { status: "authenticated"; user: AuthenticatedUser }
  | { status: "unauthenticated" }
  | { status: "invalid-role" };

async function getCookieSessionUser(
  req: Request,
): Promise<SessionLookupResult> {
  // Loaded only for cookie-session authentication so JWT-only paths do not
  // initialize the full Better Auth instance.
  const { auth } = await import("../lib/auth.ts");
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });

  if (!session?.user) {
    return { status: "unauthenticated" };
  }

  const { id, email, role } = session.user;
  if (!isUserRole(role)) {
    return { status: "invalid-role" };
  }

  return { status: "authenticated", user: { id, email, role } };
}

/**
 * Authentication middleware supporting both existing Better Auth cookie
 * sessions and JWT Bearer tokens. If an Authorization header is present, it
 * must be a valid Bearer token; invalid Bearer tokens never fall back to
 * cookies.
 */
export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (req.headers.authorization !== undefined) {
    await requireJWT(req, res, next);
    return;
  }

  setNoStore(res);

  try {
    const result = await getCookieSessionUser(req);
    if (result.status === "unauthenticated") {
      sendUnauthorized(res, "Authentication required.");
      return;
    }
    if (result.status === "invalid-role") {
      sendUnauthorized(res, "Invalid user role.");
      return;
    }

    res.locals.authUser = result.user satisfies AuthenticatedUser;
    next();
  } catch (error: unknown) {
    console.error("Failed to validate session:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
      },
    });
  }
};

/**
 * Optional authentication middleware for public routes that personalize
 * behavior when credentials are supplied. A present Authorization header is
 * verified strictly; requests without credentials continue unauthenticated.
 */
export const optionalAuthenticate = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (req.headers.authorization !== undefined) {
    await requireJWT(req, res, next);
    return;
  }

  setNoStore(res);

  try {
    const result = await getCookieSessionUser(req);
    if (result.status === "unauthenticated") {
      next();
      return;
    }
    if (result.status === "invalid-role") {
      res.status(403).json({
        error: {
          code: "FORBIDDEN",
          message: "Invalid user role.",
        },
      });
      return;
    }

    res.locals.authUser = result.user satisfies AuthenticatedUser;
    next();
  } catch (error: unknown) {
    console.error("Failed to validate optional session:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
      },
    });
  }
};

/**
 * Role authorization middleware. Use after `requireJWT` or `authenticate`.
 */
export const requireRole = (...allowedRoles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user: AuthenticatedUser | undefined = res.locals.authUser;

    if (!user) {
      sendUnauthorized(res, "Authentication required.");
      return;
    }

    if (!allowedRoles.includes(user.role)) {
      setNoStore(res);
      res.status(403).json({
        error: {
          code: "FORBIDDEN",
          message: "Insufficient permissions.",
        },
      });
      return;
    }

    next();
  };
};
