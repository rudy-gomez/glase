import type { NextConfig } from "next";

// Exportación estática: la interfaz se publica en Azure Static Web Apps
// y consulta la API por HTTPS (ADR-010).
const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
};

export default config;
