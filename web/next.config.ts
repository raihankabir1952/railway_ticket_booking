import type { NextConfig } from "next";

const backendUrl =
  process.env.BACKEND_URL?.trim() ||
  process.env.NEXT_PUBLIC_API_URL?.trim();

if (!backendUrl) {
  throw new Error(
    "BACKEND_URL (or NEXT_PUBLIC_API_URL) is required to configure API rewrites.",
  );
}

try {
  const parsed = new URL(backendUrl);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("unsupported protocol");
  }
} catch {
  throw new Error(
    "BACKEND_URL (or NEXT_PUBLIC_API_URL) must be a valid http(s) URL.",
  );
}

const normalizedBackendUrl = backendUrl.replace(/\/+$/, "");

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/auth/:path*",
        destination: `${normalizedBackendUrl}/api/auth/:path*`,
      },
      {
        source: "/api/v1/:path*",
        destination: `${normalizedBackendUrl}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
