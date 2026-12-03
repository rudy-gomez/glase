import { createPublicKey, createVerify, type JsonWebKey, type KeyObject } from "node:crypto";
import type { VerificadorGoogle } from "../aplicacion/puertos";

const CERTIFICADOS = "https://www.googleapis.com/oauth2/v3/certs";
const EMISORES = ["https://accounts.google.com", "accounts.google.com"];

const base64url = (texto: string) => Buffer.from(texto, "base64url");

/**
 * Verifica el ID token (JWT RS256) que entrega Google Identity Services:
 * firma con las claves públicas de Google, emisor, audiencia, vigencia y
 * correo verificado. Sin dependencias: usa el módulo crypto de Node.
 */
export class VerificadorGoogleJwt implements VerificadorGoogle {
  private claves = new Map<string, KeyObject>();
  private clavesHasta = 0;

  constructor(readonly clientId: string) {}

  async verificar(credencial: string): Promise<{ email: string } | null> {
    const partes = credencial.split(".");
    if (partes.length !== 3) return null;
    const [cabecera, cuerpo, firma] = partes as [string, string, string];

    try {
      const { alg, kid } = JSON.parse(base64url(cabecera).toString("utf8")) as { alg?: string; kid?: string };
      if (alg !== "RS256" || !kid) return null;

      const clave = await this.clave(kid);
      if (!clave) return null;

      const verificador = createVerify("RSA-SHA256");
      verificador.update(`${cabecera}.${cuerpo}`);
      if (!verificador.verify(clave, base64url(firma))) return null;

      const datos = JSON.parse(base64url(cuerpo).toString("utf8")) as {
        iss?: string;
        aud?: string;
        exp?: number;
        email?: string;
        email_verified?: boolean | string;
      };
      const ahora = Math.floor(Date.now() / 1000);
      const verificado = datos.email_verified === true || datos.email_verified === "true";

      if (!EMISORES.includes(datos.iss ?? "")) return null;
      if (datos.aud !== this.clientId) return null;
      if (!datos.exp || datos.exp < ahora - 60) return null;
      if (!datos.email || !verificado) return null;

      return { email: datos.email };
    } catch {
      return null;
    }
  }

  /** Claves públicas de Google, guardadas hasta que su caché HTTP vence. */
  private async clave(kid: string): Promise<KeyObject | undefined> {
    if (Date.now() > this.clavesHasta || !this.claves.has(kid)) {
      const respuesta = await fetch(CERTIFICADOS);
      if (!respuesta.ok) return undefined;

      const { keys } = (await respuesta.json()) as { keys: (JsonWebKey & { kid: string })[] };
      this.claves = new Map(keys.map((jwk) => [jwk.kid, createPublicKey({ key: jwk, format: "jwk" })]));

      const maxAge = Number(/max-age=(\d+)/.exec(respuesta.headers.get("cache-control") ?? "")?.[1] ?? 3600);
      this.clavesHasta = Date.now() + maxAge * 1000;
    }

    return this.claves.get(kid);
  }
}
