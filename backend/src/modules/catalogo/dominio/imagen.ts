import { ErrorDominio } from "../../../shared/dominio/errores";

export const TAMANO_MAXIMO_IMAGEN = 5 * 1024 * 1024;

export type FormatoImagen = "image/jpeg" | "image/png" | "image/webp";

/**
 * CA-03.4: identifica el formato por la firma binaria del archivo,
 * no por su extensión ni por lo que declara el navegador.
 */
export function detectarFormatoImagen(contenido: Buffer): FormatoImagen {
  const esJpeg = contenido[0] === 0xff && contenido[1] === 0xd8 && contenido[2] === 0xff;
  const esPng = contenido
    .subarray(0, 8)
    .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const esWebp =
    contenido.subarray(0, 4).toString("ascii") === "RIFF" &&
    contenido.subarray(8, 12).toString("ascii") === "WEBP";

  if (contenido.length > TAMANO_MAXIMO_IMAGEN) {
    throw imagenInvalida();
  }

  if (esJpeg) return "image/jpeg";
  if (esPng) return "image/png";
  if (esWebp) return "image/webp";

  throw imagenInvalida();
}

function imagenInvalida() {
  return new ErrorDominio(
    "REGLA",
    "IMAGEN_INVALIDA",
    "La foto debe ser JPEG, PNG o WebP y pesar como máximo 5 MB.",
  );
}
