import type { NextConfig } from "next";
import { randomUUID } from "node:crypto";
import { MAX_RESOURCE_REQUEST_BYTES } from "./lib/class-resource-limits";

const appVersion = process.env.NEXT_DEPLOYMENT_ID || randomUUID();

const nextConfig: NextConfig = {
  deploymentId: appVersion,
  env: { NEXT_PUBLIC_APP_VERSION: appVersion },
  output: "standalone",
  reactStrictMode: true,
  poweredByHeader: false,
  allowedDevOrigins: ["127.0.0.1"],
  experimental: { proxyClientMaxBodySize: MAX_RESOURCE_REQUEST_BYTES },
};

export default nextConfig;
