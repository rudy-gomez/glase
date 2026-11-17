import type { SesionRepository } from "./puertos";

/** CA-11.6: la sesión queda revocada aunque alguien conserve la cookie. */
export class CerrarSesion {
  constructor(private readonly sesiones: SesionRepository) {}

  ejecutar(sesionId: string): Promise<void> {
    return this.sesiones.revocar(sesionId);
  }
}
