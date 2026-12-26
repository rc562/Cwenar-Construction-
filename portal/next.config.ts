import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "unpdf", "mammoth", "xlsx"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
