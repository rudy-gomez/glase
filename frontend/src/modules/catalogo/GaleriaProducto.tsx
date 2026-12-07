"use client";

import { ImagePlus, LoaderCircle, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { comprimirImagen } from "@/modules/tienda/comprimirImagen";
import { ErrorApi } from "@/shared/api/cliente";
import { useAvisos } from "@/shared/ui/Avisos";
import { catalogoApi, MAX_FOTOS_GALERIA, type Producto, urlFotoGaleria } from "./api";

/**
 * Más fotos del producto para la carta: otros ángulos, el corte, el detalle.
 * Se suben al instante, como el modelo 3D, sin esperar a "Guardar cambios".
 */
export function GaleriaProducto({ producto, alCambiar }: { producto: Producto; alCambiar: () => void }) {
  const avisar = useAvisos();
  const entrada = useRef<HTMLInputElement>(null);
  const [galeria, setGaleria] = useState(producto.galeria ?? []);
  const [ocupado, setOcupado] = useState<string | null>(null);

  useEffect(() => setGaleria(producto.galeria ?? []), [producto]);
  const lugares = MAX_FOTOS_GALERIA - galeria.length;

  async function subir(archivos: FileList | null) {
    if (entrada.current) entrada.current.value = "";
    const elegidas = Array.from(archivos ?? []).slice(0, lugares);
    if (elegidas.length === 0) return;

    setOcupado("subiendo");
    try {
      let actual = producto;
      for (const archivo of elegidas) {
        if (!/^image\/(jpeg|png|webp)$/.test(archivo.type)) {
          avisar(`«${archivo.name}» no es JPG, PNG ni WebP.`, "error");
          continue;
        }
        actual = await catalogoApi.agregarFotoGaleria(producto.id, await comprimirImagen(archivo, 1600));
        setGaleria(actual.galeria);
      }
      avisar(elegidas.length === 1 ? "Foto agregada a la carta" : "Fotos agregadas a la carta");
      alCambiar();
    } catch (err) {
      avisar(err instanceof ErrorApi ? err.message : "No se pudo subir la foto.", "error");
    } finally {
      setOcupado(null);
    }
  }

  async function quitar(referencia: string) {
    setOcupado(referencia);
    try {
      const actual = await catalogoApi.quitarFotoGaleria(producto.id, referencia);
      setGaleria(actual.galeria);
      alCambiar();
    } catch (err) {
      avisar(err instanceof ErrorApi ? err.message : "No se pudo quitar la foto.", "error");
    } finally {
      setOcupado(null);
    }
  }

  return (
    <div className="rounded-2xl p-4 ring-1 ring-chocolate-100 ring-inset">
      <p className="text-[15px] font-semibold">Más fotos para la carta</p>
      <p className="text-[13px] text-chocolate-500">
        Hasta {MAX_FOTOS_GALERIA}: otro ángulo, el corte por dentro, un detalle. Tus clientes las pasan con el
        dedo.
      </p>
      <ul className="mt-3 grid grid-cols-4 gap-2">
        {galeria.map((referencia) => (
          <li key={referencia} className="relative aspect-square">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={urlFotoGaleria(producto.id, referencia)}
              alt=""
              className="size-full rounded-xl object-cover ring-1 ring-chocolate-100"
            />
            <button
              type="button"
              onClick={() => quitar(referencia)}
              disabled={ocupado !== null}
              aria-label="Quitar esta foto"
              className="absolute -top-1.5 -right-1.5 grid size-7 place-items-center rounded-full bg-white text-cereza-700 shadow ring-1 ring-chocolate-100 disabled:opacity-50"
            >
              {ocupado === referencia ? (
                <LoaderCircle className="size-3.5 animate-spin" />
              ) : (
                <X className="size-3.5" />
              )}
            </button>
          </li>
        ))}
        {lugares > 0 && (
          <li className="aspect-square">
            <button
              type="button"
              onClick={() => entrada.current?.click()}
              disabled={ocupado !== null}
              className="grid size-full place-items-center rounded-xl border-2 border-dashed border-chocolate-200 text-chocolate-500 transition hover:border-chocolate-400 hover:text-chocolate-700 disabled:opacity-60"
            >
              {ocupado === "subiendo" ? (
                <LoaderCircle className="size-5 animate-spin" />
              ) : (
                <span className="flex flex-col items-center gap-1 text-[12px] font-medium">
                  <ImagePlus className="size-5" /> Agregar
                </span>
              )}
            </button>
          </li>
        )}
      </ul>
      <input
        ref={entrada}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => subir(e.target.files)}
      />
    </div>
  );
}
