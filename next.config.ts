import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", "*.vercel.run", "*.p1.mlaiworld.com"],
  serverExternalPackages: ["exceljs"],
  images: { unoptimized: true },
};

export default nextConfig;
