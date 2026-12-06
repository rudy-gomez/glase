import { ErrorDominio } from "../../../shared/dominio/errores";

/** Un modelo 3D comprimido pesa 1–5 MB; el límite evita que la carta sea pesada. */
export const TAMANO_MAXIMO_MODELO = 15 * 1024 * 1024;

export const TIPO_MODELO = "model/gltf-binary";
export type TipoModelo = typeof TIPO_MODELO;

/**
 * Valida que el archivo sea glTF binario (.glb) versión 2 por su cabecera:
 * «glTF», la versión y la longitud declarada, no por la extensión.
 */
export function validarModelo3d(contenido: Buffer): TipoModelo {
  const esGlb =
    contenido.length >= 20 &&
    contenido.subarray(0, 4).toString("ascii") === "glTF" &&
    contenido.readUInt32LE(4) === 2 &&
    contenido.readUInt32LE(8) === contenido.length;

  if (!esGlb || contenido.length > TAMANO_MAXIMO_MODELO) {
    throw new ErrorDominio(
      "REGLA",
      "MODELO_INVALIDO",
      "El modelo 3D debe ser un archivo .glb (glTF 2.0) de máximo 15 MB.",
    );
  }

  return TIPO_MODELO;
}
