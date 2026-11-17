import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Proveedores } from "./proveedores";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Sweetly", template: "%s · Sweetly" },
  description: "Gestión para pastelerías: catálogo, inventario, equipo y sucursales.",
  applicationName: "Sweetly",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/iconos/icono.svg", type: "image/svg+xml" }],
    apple: "/iconos/apple-touch-icon.png",
  },
  appleWebApp: { capable: true, title: "Sweetly", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

// Vista de aplicación: sin zoom con los dedos y ocupando toda la pantalla del celular.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#fff8f6",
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
