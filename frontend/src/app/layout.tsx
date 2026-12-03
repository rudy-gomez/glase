import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Proveedores } from "./proveedores";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Glasé", template: "%s · Glasé" },
  description: "Gestión para pastelerías: catálogo, inventario, equipo y sucursales.",
  applicationName: "Glasé",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "32x32" },
      { url: "/iconos/icono.svg", type: "image/svg+xml" },
    ],
    apple: "/iconos/apple-touch-icon.png",
  },
  appleWebApp: { capable: true, title: "Glasé", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

// Vista de aplicación: sin zoom con los dedos y ocupando toda la pantalla del celular.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#f8f6f1",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-PE">
      <body>
        <Proveedores>{children}</Proveedores>
      </body>
    </html>
  );
}
