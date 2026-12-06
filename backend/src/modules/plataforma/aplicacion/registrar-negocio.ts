import { ErrorDominio } from "../../../shared/dominio/errores";
import { fechaEnLima, sumarDias } from "../../../shared/dominio/fechas";
import { recortar } from "../../../shared/dominio/texto";
import { correoAdministradorEnUso, planNoDisponible } from "../dominio/errores";
import type { AltaDeAdministrador, NegocioRepository, PlanRepository } from "./puertos";

interface DatosNegocio {
  nombre: string;
  planId: string;
  /** Días de prueba antes del primer pago (0 = vence hoy y se espera el pago). */
  diasPrueba: number;
  administrador: { nombre: string; email: string };
}

/** CA-01.1 y CA-01.2: crea el negocio activo, con su plan y su administrador. */
export class RegistrarNegocio {
  constructor(
    private readonly negocios: NegocioRepository,
    private readonly planes: PlanRepository,
    private readonly administradores: AltaDeAdministrador,
  ) {}

  async ejecutar(datos: DatosNegocio, ahora = new Date()) {
    const plan = await this.planes.buscar(datos.planId);
    if (!plan || !plan.activo) throw planNoDisponible();

    if (!Number.isInteger(datos.diasPrueba) || datos.diasPrueba < 0 || datos.diasPrueba > 60) {
      throw new ErrorDominio("REGLA", "PRUEBA_INVALIDA", "El periodo de prueba debe ser de 0 a 60 días.");
    }

    // Se revisa antes de crear nada, para no dejar un negocio sin administrador.
    if (!(await this.administradores.correoDisponible(datos.administrador.email))) {
      throw correoAdministradorEnUso();
    }

    const hoy = fechaEnLima(ahora);
    const negocio = await this.negocios.crear({
      nombre: recortar(datos.nombre),
      planId: plan.id,
      limiteSucursales: plan.limiteSucursales,
      limiteUsuarios: plan.limiteUsuarios,
      tiendaHabilitada: plan.incluyeTienda,
      suscripcionInicio: hoy,
      suscripcionVence: sumarDias(hoy, datos.diasPrueba),
    });

    try {
      const administrador = await this.administradores.registrar(negocio.id, datos.administrador);
      return { negocio, administrador };
    } catch (error) {
      // Compensación: si el administrador no se pudo crear, el negocio tampoco queda.
      await this.negocios.eliminar(negocio.id);
      throw error;
    }
  }
}
