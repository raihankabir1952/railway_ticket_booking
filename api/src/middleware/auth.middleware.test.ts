import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import test from "node:test";

import { SignJWT, exportJWK, generateKeyPair, type CryptoKey } from "jose";

const keyPair = await generateKeyPair("EdDSA", {
  crv: "Ed25519",
  extractable: true,
});
const publicJwk = await exportJWK(keyPair.publicKey);
const privateKey: CryptoKey = keyPair.privateKey;
const KEY_ID = "test-jwt-key";

const jwksServer: Server = createServer((req, res) => {
  if (req.url === "/api/auth/jwks") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        keys: [
          {
            ...publicJwk,
            kid: KEY_ID,
            alg: "EdDSA",
            use: "sig",
          },
        ],
      }),
    );
    return;
  }

  res.writeHead(404);
  res.end();
});

await new Promise<void>((resolve) => {
  jwksServer.listen(0, "127.0.0.1", resolve);
});

const { port } = jwksServer.address() as AddressInfo;
const issuer = `http://127.0.0.1:${port}`;
process.env.BETTER_AUTH_URL = issuer;

const { authenticate, extractBearerToken, requireJWT, requireRole } =
  await import("./auth.middleware.ts");

test.after(() => {
  jwksServer.closeAllConnections();
  jwksServer.close();
});

const createMockResponse = () => {
  const res = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    body: undefined as unknown,
    locals: {} as Record<string, unknown>,
    set(name: string, value: string) {
      res.headers[name.toLowerCase()] = value;
      return res;
    },
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(payload: unknown) {
      res.body = payload;
      return res;
    },
  };

  return res;
};

const signToken = async (
  claims: Record<string, unknown>,
  options: {
    issuer?: string;
    audience?: string;
    expiresIn?: string | number;
    subject?: string;
  } = {},
) => {
  return await new SignJWT(claims)
    .setProtectedHeader({ alg: "EdDSA", kid: KEY_ID })
    .setIssuer(options.issuer ?? issuer)
    .setAudience(options.audience ?? issuer)
    .setSubject(options.subject ?? String(claims.id ?? "user-1"))
    .setIssuedAt()
    .setExpirationTime(options.expiresIn ?? "15m")
    .sign(privateKey);
};

test("extractBearerToken only accepts a single Bearer token", () => {
  assert.equal(extractBearerToken(undefined), null);
  assert.equal(extractBearerToken(""), null);
  assert.equal(extractBearerToken("Basic abc"), null);
  assert.equal(extractBearerToken("Bearer"), null);
  assert.equal(extractBearerToken("Bearer a b"), null);
  assert.equal(extractBearerToken("Bearer   token-value"), "token-value");
  assert.equal(extractBearerToken("bearer token-value"), "token-value");
});

test("requireJWT rejects missing, malformed, and invalid tokens with 401", async () => {
  for (const authorization of [
    undefined,
    "Basic abc",
    "Bearer malformed",
    "Bearer a.b.c",
  ]) {
    const req = { headers: { authorization } } as never;
    const res = createMockResponse();
    let nextCalled = false;

    await requireJWT(req, res as never, () => {
      nextCalled = true;
    });

    assert.equal(res.statusCode, 401, `authorization=${String(authorization)}`);
    assert.equal(res.locals.authUser, undefined);
    assert.equal(nextCalled, false);
  }
});

test("requireJWT accepts a valid token and extracts only verified claims", async () => {
  const token = await signToken({
    id: "user-1",
    email: "passenger@example.com",
    role: "PASSENGER",
  });
  const req = {
    headers: { authorization: `Bearer ${token}` },
  } as never;
  const res = createMockResponse();
  let nextCalled = false;

  await requireJWT(req, res as never, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.deepEqual(res.locals.authUser, {
    id: "user-1",
    email: "passenger@example.com",
    role: "PASSENGER",
  });
});

test("requireJWT rejects tokens with invalid signature, claims, or role", async () => {
  const validToken = await signToken({
    id: "user-1",
    email: "passenger@example.com",
    role: "PASSENGER",
  });
  const [headerPart, payloadPart, signaturePart] = validToken.split(".");
  const tamperedToken = `${headerPart}.${payloadPart}.${
    signaturePart.startsWith("A") ? "B" : "A"
  }${signaturePart.slice(1)}`;

  const invalidTokens = [
    tamperedToken,
    await signToken(
      { id: "user-1", email: "passenger@example.com", role: "PASSENGER" },
      { issuer: "https://wrong-issuer.example" },
    ),
    await signToken(
      { id: "user-1", email: "passenger@example.com", role: "PASSENGER" },
      { audience: "https://wrong-audience.example" },
    ),
    await signToken(
      { id: "user-1", email: "passenger@example.com", role: "PASSENGER" },
      { expiresIn: Math.floor(Date.now() / 1000) - 60 },
    ),
    await signToken({ id: "user-1", email: "passenger@example.com" }),
    await signToken({
      id: "user-1",
      email: "passenger@example.com",
      role: "SUPER_ADMIN",
    }),
    await signToken(
      { id: "user-1", email: "passenger@example.com", role: "PASSENGER" },
      { subject: "another-user" },
    ),
  ];

  for (const token of invalidTokens) {
    const req = {
      headers: { authorization: `Bearer ${token}` },
    } as never;
    const res = createMockResponse();
    let nextCalled = false;

    await requireJWT(req, res as never, () => {
      nextCalled = true;
    });

    assert.equal(res.statusCode, 401);
    assert.equal(res.locals.authUser, undefined);
    assert.equal(nextCalled, false);
  }
});

test("authenticate never falls back to cookie auth for a bad Bearer token", async () => {
  const req = {
    headers: {
      authorization: "Bearer invalid-token",
      cookie: "better-auth.session_token=stale-session",
    },
  } as never;
  const res = createMockResponse();
  let nextCalled = false;

  await authenticate(req, res as never, () => {
    nextCalled = true;
  });

  assert.equal(res.statusCode, 401);
  assert.equal(nextCalled, false);
});

test("authenticate accepts a valid Bearer token", async () => {
  const token = await signToken({
    id: "user-2",
    email: "operator@example.com",
    role: "OPERATOR",
  });
  const req = {
    headers: { authorization: `Bearer ${token}` },
  } as never;
  const res = createMockResponse();
  let nextCalled = false;

  await authenticate(req, res as never, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.deepEqual(res.locals.authUser, {
    id: "user-2",
    email: "operator@example.com",
    role: "OPERATOR",
  });
});

test("requireRole enforces roles from the authenticated user", () => {
  const next = () => {};

  const unauthenticatedRes = createMockResponse();
  requireRole("ADMIN")(
    {} as never,
    unauthenticatedRes as never,
    next,
  );
  assert.equal(unauthenticatedRes.statusCode, 401);

  const forbiddenRes = createMockResponse();
  forbiddenRes.locals.authUser = {
    id: "user-1",
    email: "passenger@example.com",
    role: "PASSENGER",
  };
  requireRole("OPERATOR", "ADMIN")(
    {} as never,
    forbiddenRes as never,
    next,
  );
  assert.equal(forbiddenRes.statusCode, 403);

  const allowedRes = createMockResponse();
  allowedRes.locals.authUser = {
    id: "user-2",
    email: "operator@example.com",
    role: "OPERATOR",
  };
  let allowedNextCalled = false;
  requireRole("OPERATOR")({} as never, allowedRes as never, () => {
    allowedNextCalled = true;
  });
  assert.equal(allowedNextCalled, true);
});
