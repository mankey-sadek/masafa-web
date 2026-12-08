import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  transpilePackages: ["@masafa/api", "@masafa/ui", "@masafa/utils", "@masafa/i18n"],
  poweredByHeader: false,
  // صورة Docker صغيرة: server.js + الحزم المطلوبة فقط (انظر deploy/Dockerfile)
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../.."),
};

export default withNextIntl(nextConfig);
