import "@gestaomrchrono/env/web";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typedRoutes: true,
  // O selo do modo de desenvolvimento cobria o botao do Catalogo Reels
  devIndicators: false,
  typescript: {
    ignoreBuildErrors: true,
  },
};

export default nextConfig;
