export function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    // Browser requests use the same-origin Next.js rewrites under /api/*.
    return "";
  }

  const configuredUrl = process.env.NEXT_PUBLIC_API_URL?.trim();

  if (!configuredUrl) {
    throw new Error(
      "NEXT_PUBLIC_API_URL is required for server-side API requests.",
    );
  }

  return configuredUrl.replace(/\/+$/, "");
}
