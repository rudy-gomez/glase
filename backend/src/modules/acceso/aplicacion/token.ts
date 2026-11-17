import { createHash, randomBytes } from "node:crypto";

/** Token opaco de sesión: 32 bytes aleatorios. En la base solo se guarda su hash. */
export function generarToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
