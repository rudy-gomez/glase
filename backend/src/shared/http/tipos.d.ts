import type { Actor } from "../dominio/actor";

declare global {
  namespace Express {
    interface Request {
      /** Identificador para relacionar los logs de una misma solicitud. */
      requestId: string;
      /** Usuario autenticado; lo completa el middleware de Acceso. */
      actor?: Actor;
    }
  }
}

export {};
