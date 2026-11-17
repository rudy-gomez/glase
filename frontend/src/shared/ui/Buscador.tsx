"use client";

import { ScanBarcode, Search, X } from "lucide-react";
import type { KeyboardEvent } from "react";

interface PropsBuscador {
  valor: string;
  alCambiar: (valor: string) => void;
  placeholder?: string;
  etiqueta?: string;
  /** Si se indica, aparece el botón para escanear con la cámara. */
  alEscanear?: () => void;
  /**
   * Un lector USB escribe el código y presiona Enter muy rápido.
   * Si el texto es un código de barras, se busca el producto exacto.
   */
  alIngresarCodigo?: (codigo: string) => void;
}

export function Buscador({
  valor,
  alCambiar,
  placeholder = "Buscar",
  etiqueta = "Buscar",
  alEscanear,
  alIngresarCodigo,
}: PropsBuscador) {
  function alPresionar(e: KeyboardEvent<HTMLInputElement>) {
    const limpio = valor.replace(/[\s-]/g, "");

    if (e.key === "Enter" && alIngresarCodigo && /^\d{8,14}$/.test(limpio)) {
      e.preventDefault();
      alIngresarCodigo(limpio);
    }
  }

  return (
    <div className="flex min-w-0 flex-1 gap-2">
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-chocolate-400" />
        <input
          type="search"
          aria-label={etiqueta}
          value={valor}
          onChange={(e) => alCambiar(e.target.value)}
          onKeyDown={alPresionar}
          placeholder={placeholder}
          enterKeyHint="search"
          className="h-11 w-full rounded-[var(--radius-control)] bg-superficie pr-10 pl-10 ring-1 ring-chocolate-200 ring-inset focus:ring-2 focus:ring-cereza-500 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {valor && (
          <button
            type="button"
            onClick={() => alCambiar("")}
            aria-label="Limpiar búsqueda"
            className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-full text-chocolate-400 hover:bg-chocolate-100"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {alEscanear && (
        <button
          type="button"
          onClick={alEscanear}
          aria-label="Escanear código de barras"
          title="Escanear código de barras"
          className="presionable grid size-11 shrink-0 place-items-center rounded-[var(--radius-control)] bg-chocolate-900 text-crema hover:bg-chocolate-800"
        >
          <ScanBarcode className="size-5" />
        </button>
      )}
    </div>
  );
}
