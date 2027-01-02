import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";

const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();

export const authClient = createAuthClient({
  ...(appUrl ? { baseURL: appUrl } : {}),

  plugins: [
    inferAdditionalFields({
      user: {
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
          type: "string",
          required: false,
          input: false,
        },
      },
    }),
  ],

  fetchOptions: {
    credentials: "include",
  },
});
