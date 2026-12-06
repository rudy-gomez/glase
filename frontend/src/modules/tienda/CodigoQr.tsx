"use client";

import { QRCodeDecoderErrorCorrectionLevel, QRCodeEncoder } from "@zxing/library";
import { useMemo } from "react";

/**
 * Trazo SVG de un código QR. Usa corrección de errores M (resiste manchas y
 * raspones en la mesa) y deja el margen de 4 módulos que piden los lectores.
 */
export function trazoQr(texto: string): { lado: number; trazo: string } {
  const matriz = QRCodeEncoder.encode(texto, QRCodeDecoderErrorCorrectionLevel.M).getMatrix();
  const tamano = matriz.getWidth();
  let trazo = "";
  for (let y = 0; y < tamano; y++) {
    for (let x = 0; x < tamano; x++) {
      if (matriz.get(x, y) === 1) trazo += `M${x + 4} ${y + 4}h1v1h-1z`;
    }
  }
  return { lado: tamano + 8, trazo };
}

/** El mismo QR como texto SVG, para la hoja de impresión. */
export function svgQr(texto: string): string {
  const { lado, trazo } = trazoQr(texto);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lado} ${lado}" shape-rendering="crispEdges"><rect width="${lado}" height="${lado}" fill="#fff"/><path d="${trazo}" fill="#000"/></svg>`;
}

/** Código QR dibujado como SVG: nítido al imprimir, sin imágenes externas. */
export function CodigoQr({ texto, className = "" }: { texto: string; className?: string }) {
  const { lado, trazo } = useMemo(() => trazoQr(texto), [texto]);

  return (
    <svg
      viewBox={`0 0 ${lado} ${lado}`}
      className={className}
      shapeRendering="crispEdges"
      role="img"
      aria-label="Código QR"
    >
      <rect width={lado} height={lado} fill="#fff" />
      <path d={trazo} fill="#000" />
    </svg>
  );
}
