"use client";

import { Box, Eye, LoaderCircle, Trash2, Upload } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { catalogoApi, descargarModelo, type Producto } from "./api";

// three.js solo se descarga si alguien abre la vista 3D.
const Visor3D = dynamic(() => import("@/modules/tienda/Visor3D"), { ssr: false });

const TAMANO_MAXIMO = 15 * 1024 * 1024;

/**
 * Modelo 3D (.glb) del producto para la tienda virtual: el cliente lo gira con
 * el dedo y lo ve sobre su mesa con realidad aumentada. Se sube aparte de la
 * foto y al instante, sin esperar a "Guardar cambios".
 */
export function ModeloProducto({ producto, alCambiar }: { producto: Producto; alCambiar: () => void }) {
  const avisar = useAvisos();
  const entrada = useRef<HTMLInputElement>(null);
  const [tiene, setTiene] = useState(producto.tieneModelo);
  const [ocupado, setOcupado] = useState(false);
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => setTiene(producto.tieneModelo), [producto]);
  // Libera la copia local del modelo al cerrar la vista.
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  async function subir(archivo: File | undefined) {
    if (entrada.current) entrada.current.value = "";
    if (!archivo) return;
    if (!archivo.name.toLowerCase().endsWith(".glb")) return avisar("Elige un archivo .glb.", "error");
    if (archivo.size > TAMANO_MAXIMO) return avisar("El modelo debe pesar como máximo 15 MB.", "error");

    setOcupado(true);
    try {
      await catalogoApi.subirModelo(producto.id, archivo);
      setTiene(true);
      setUrl(URL.createObjectURL(archivo));
      avisar("Modelo 3D listo en tu tienda");
      alCambiar();
    } catch (err) {
      avisar(err instanceof ErrorApi ? err.message : "No se pudo subir el modelo.", "error");
    } finally {
      setOcupado(false);
    }
  }

  async function ver() {
    setOcupado(true);
    try {
      setUrl(URL.createObjectURL(await descargarModelo(producto.id)));
    } catch (err) {
      avisar(err instanceof Error ? err.message : "No se pudo cargar el modelo.", "error");
    } finally {
      setOcupado(false);
    }
  }

  async function quitar() {
    setOcupado(true);
    try {
      await catalogoApi.quitarModelo(producto.id);
      setTiene(false);
      setUrl(null);
      avisar("Modelo 3D quitado");
      alCambiar();
    } catch (err) {
      avisar(err instanceof ErrorApi ? err.message : "No se pudo quitar el modelo.", "error");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="rounded-2xl p-4 ring-1 ring-chocolate-100 ring-inset">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-arandano-100 text-arandano-600">
          {ocupado ? <LoaderCircle className="size-5 animate-spin" /> : <Box className="size-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold">{tiene ? "Tiene modelo 3D" : "Sin modelo 3D"}</p>
          <p className="text-[13px] text-chocolate-500">
            Archivo .glb de hasta 15 MB. Puedes crearlo escaneando el producto con apps como Polycam o KIRI.
          </p>
        </div>
      </div>

      {url && (
        <div className="mt-3 aspect-square overflow-hidden rounded-xl bg-harina">
          <Visor3D url={url} />
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <Boton
          variante="secundario"
          tamano="sm"
          icono={<Upload className="size-4" />}
          disabled={ocupado}
          onClick={() => entrada.current?.click()}
        >
          {tiene ? "Reemplazar" : "Subir modelo"}
        </Boton>
        {tiene && !url && (
          <Boton
            variante="fantasma"
            tamano="sm"
            icono={<Eye className="size-4" />}
            disabled={ocupado}
            onClick={ver}
          >
            Ver en 3D
          </Boton>
        )}
        {tiene && (
          <Boton
            variante="fantasma"
            tamano="sm"
            className="ml-auto text-cereza-700"
            icono={<Trash2 className="size-4" />}
            disabled={ocupado}
            onClick={quitar}
          >
            Quitar
          </Boton>
        )}
      </div>
      <input
        ref={entrada}
        type="file"
        accept=".glb,model/gltf-binary"
        className="hidden"
        onChange={(e) => subir(e.target.files?.[0])}
      />
    </div>
  );
}
