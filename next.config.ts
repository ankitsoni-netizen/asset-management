import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["nodemailer"],
  experimental: {
    // Middleware clones every request body. The default 10MB cap cuts off
    // inventory photo uploads and the route then fails while parsing the form.
    middlewareClientMaxBodySize: "32mb",
  },
  turbopack: {
    root: process.cwd(),
  },
  images: {
    localPatterns: [
      { pathname: "/brand/**" },
      { pathname: "/api/media/**" },
    ],
  },
};

export default nextConfig;
