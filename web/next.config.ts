// import type { NextConfig } from "next"

// const nextConfig: NextConfig = {}

// export default nextConfig

//deploy for phone
import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/auth/:path*",
        destination: `${process.env.BACKEND_URL || "http://localhost:5000"}/api/auth/:path*`,
      },
    ]
  },
}

export default nextConfig