import type { NextConfig } from "next";

// Fix Node.js 25+ Web Storage SSR compatibility
require("./node-compat.cjs");

const nextConfig: NextConfig = {
  devIndicators: false,
};

export default nextConfig;
