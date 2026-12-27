// import type { NextConfig } from "next"

// const nextConfig: NextConfig = {}

// export default nextConfig

//deploy for phone
import type { NextConfig } from "next"

const backend = process.env.BACKEND_URL || "http://localhost:5000"

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/auth/:path*",
        destination: `${backend}/api/auth/:path*`,
      },
      {
        source: "/api/v1/:path*",
        destination: `${backend}/api/v1/:path*`,
      },
    ]
  },
}

export default nextConfig