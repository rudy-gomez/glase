import { createHash, randomBytes, randomInt } from "node:crypto";

// Sin letras que se confundan al leer (0/O, 1/I/L).
const ALFABETO = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** Código del QR de una mesa: 10 caracteres aleatorios, imposible de adivinar. */
export function generarCodigoMesa(): string {
  return Array.from({ length: 10 }, () => ALFABETO[randomInt(ALFABETO.length)]).join("");
}

/** Token del pase: solo viaja en la cookie; en la base se guarda su huella. */
export function generarTokenPase(): string {
  return randomBytes(24).toString("base64url");
}

export const huella = (token: string) => createHash("sha256").update(token).digest("hex");
