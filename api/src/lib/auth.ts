import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";

import { db, client } from "../config/db.ts";

export const auth = betterAuth({
  database: mongodbAdapter(db, {
    client,
  }),

  secret: process.env.BETTER_AUTH_SECRET,

  baseURL: process.env.BETTER_AUTH_URL,
  trustedOrigins: ["http://localhost:3000"],

  emailAndPassword: {
    enabled: true,
  },

  user: {
    additionalFields: {
      phoneNumber: {
        type: "string",
        required: true,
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