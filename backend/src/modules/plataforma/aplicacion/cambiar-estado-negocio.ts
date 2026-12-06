import { negocioNoEncontrado, planNoDisponible } from "../dominio/errores";
import { verificarNuevoLimite } from "../dominio/negocio";
import type { AltaDeAdministrador, CambiosNegocio, NegocioRepository, PlanRepository } from "./puertos";

/** CA-01.3: suspende o reactiva un negocio, cambia su plan, ajusta sus límites o sus módulos. */
export class CambiarEstadoNegocio {
  constructor(
    private readonly negocios: NegocioRepository,
    private readonly planes: PlanRepository,
    private readonly accesos: AltaDeAdministrador,
  ) {}

  async ejecutar(id: string, cambios: CambiosNegocio) {
    const negocio = await this.negocios.buscar(id);
    if (!negocio) throw negocioNoEncontrado();

    const aplicar: CambiosNegocio = { ...cambios };

    // Cambiar de plan aplica sus límites, salvo que se indiquen otros.
    if (cambios.planId && cambios.planId !== negocio.planId) {
      const plan = await this.planes.buscar(cambios.planId);
      if (!plan || !plan.activo) throw planNoDisponible();

      aplicar.limiteSucursales ??= plan.limiteSucursales;
      aplicar.limiteUsuarios ??= plan.limiteUsuarios;
      aplicar.tiendaHabilitada ??= plan.incluyeTienda;
    }

    if (aplicar.limiteSucursales !== undefined) {
      verificarNuevoLimite(aplicar.limiteSucursales, negocio.sucursales, "sucursales");
    }

    if (aplicar.limiteUsuarios !== undefined) {
      verificarNuevoLimite(aplicar.limiteUsuarios, await this.negocios.contarUsuarios(id), "usuarios");
    }

    const actualizado = await this.negocios.actualizar(id, aplicar);

    // Al suspender, nadie del negocio conserva una sesión abierta.
    if (cambios.estado === "SUSPENDIDO") {
      await this.accesos.revocarSesionesDelNegocio(id);
    }

    return actualizado;
  }
}
