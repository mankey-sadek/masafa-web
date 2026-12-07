import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  transpilePackages: ["@masafa/api", "@masafa/ui", "@masafa/utils", "@masafa/i18n"],
  poweredByHeader: false,
};

export default withNextIntl(nextConfig);
