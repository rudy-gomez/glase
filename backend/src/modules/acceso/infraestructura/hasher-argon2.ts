import argon2 from "argon2";
import type { Hasher } from "../aplicacion/puertos";

/** Adaptador del puerto Hasher con Argon2id (parámetros recomendados por OWASP). */
export class HasherArgon2 implements Hasher {
  hash(password: string): Promise<string> {
    return argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 19_456,
      timeCost: 2,
      parallelism: 1,
    });
  }

  async verificar(hash: string, password: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, password);
    } catch {
      return false;
    }
  }
}
