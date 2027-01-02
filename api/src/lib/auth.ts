import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins";

import { db, client } from "../config/db.ts";
import {
  getAuthCookieSettings,
  getFrontendOrigins,
  requireEnv,
  requireEnvUrl,
} from "../config/env.ts";
import {
  JWT_ALGORITHM,
  JWT_AUDIENCE,
  JWT_EXPIRATION_TIME,
  JWT_ISSUER,
} from "./jwt-config.ts";

const trustedOrigins = getFrontendOrigins();
const cookieAttributes = getAuthCookieSettings();

export const auth = betterAuth({
  database: mongodbAdapter(db, {
    client,
  }),

  secret: requireEnv("BETTER_AUTH_SECRET"),

  baseURL: requireEnvUrl("BETTER_AUTH_URL"),
  trustedOrigins,

  advanced: {
    defaultCookieAttributes: cookieAttributes,
    cookies: {
      session_token: {
        attributes: cookieAttributes,
      },
    },
  },

  emailAndPassword: {
    enabled: true,
  },

  user: {
    additionalFields: {
      phoneNumber: {
        type: "string",
        required: true,
      },

      address: {
        type: "string",
        required: false,
      },

      city: {
        type: "string",
        required: false,
      },

      role: {
        type: ["PASSENGER", "OPERATOR", "ADMIN"],
        required: false,
        defaultValue: "PASSENGER",
        input: false,
      },
    },
  },

  plugins: [
    jwt({
      jwks: {
        keyPairConfig: { alg: JWT_ALGORITHM },
        // Private-key encryption is enabled by default; keep it enabled.
        disablePrivateKeyEncryption: false,
      },
      jwt: {
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
        expirationTime: JWT_EXPIRATION_TIME,
        definePayload: ({ user }) => ({
          id: user.id,
          email: user.email,
          role: user.role,
        }),
      },
    }),
  ],
});
