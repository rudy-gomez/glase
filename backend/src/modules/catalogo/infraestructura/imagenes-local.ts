import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, extname, join, resolve } from "node:path";
import type { AlmacenImagenes } from "../aplicacion/puertos";
import type { FormatoImagen } from "../dominio/imagen";
import type { TipoModelo } from "../dominio/modelo3d";

const TIPOS: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".glb": "model/gltf-binary",
};

/** Adaptador para desarrollo: guarda las fotos en una carpeta del proyecto. */
export class ImagenesLocal implements AlmacenImagenes {
  private readonly raiz: string;

  constructor(carpeta: string) {
    this.raiz = resolve(carpeta);
  }

  async guardar(clave: string, contenido: Buffer, _tipo: FormatoImagen | TipoModelo) {
    const ruta = this.ruta(clave);

    await mkdir(dirname(ruta), { recursive: true });
    await writeFile(ruta, contenido);
  }

  async obtener(clave: string) {
    try {
      const contenido = await readFile(this.ruta(clave));
      return { contenido, tipo: TIPOS[extname(clave)] ?? "application/octet-stream" };
    } catch {
      return null;
    }
  }

  /** La clave la genera el servidor, pero igual se impide salir de la carpeta. */
  private ruta(clave: string): string {
    const ruta = resolve(join(this.raiz, clave));

    if (!ruta.startsWith(this.raiz)) {
      throw new Error("Clave de imagen no válida");
    }

    return ruta;
  }
}
