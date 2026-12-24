
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";

import { db, client } from "../config/db.ts";

const trustedOrigins = [
  "http://localhost:3000",
  ...(process.env.FRONTEND_URL || "")
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean),
];

export const auth = betterAuth({
  database: mongodbAdapter(db, {
    client,
  }),

  secret: process.env.BETTER_AUTH_SECRET,

  baseURL: process.env.BETTER_AUTH_URL,
  trustedOrigins,

  advanced: {
    defaultCookieAttributes: {
      sameSite: "none",
      secure: true,
      httpOnly: true,
    },
    cookies: {
      session_token: {
        attributes: {
          sameSite: "none",
          secure: true,
          httpOnly: true,
        },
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
});
