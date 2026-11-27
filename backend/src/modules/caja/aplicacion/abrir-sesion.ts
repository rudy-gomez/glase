import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import { aCentimos } from "../../../shared/dominio/importe";
import {
  cajaInactiva,
  cajaNoEncontrada,
  cajaOcupada,
  fueraDeTurno,
  sesionYaAbierta,
  sucursalInactiva,
} from "../dominio/errores";
import type { CajaRepository, SucursalesConsulta, TurnosConsulta } from "./puertos";
import { vistaSesion } from "./vista-sesion";

/** CA-06.2 a CA-06.5: abre una sesión de caja con su fondo inicial. */
export class AbrirSesion {
  constructor(
    private readonly cajas: CajaRepository,
    private readonly sucursales: SucursalesConsulta,
    private readonly turnos: TurnosConsulta,
  ) {}

  async ejecutar(actor: ActorDeNegocio, datos: { cajaId: string; fondoInicial: number }, ahora = new Date()) {
    const fondoInicial = aCentimos(datos.fondoInicial, { permitirCero: true });

    const caja = await this.cajas.buscarCaja(actor.negocioId, datos.cajaId);
    const esDeSusSucursales = actor.rol === "ADMIN" || actor.sucursalIds.includes(caja?.sucursalId ?? "");
    if (!caja || !esDeSusSucursales) throw cajaNoEncontrada();

    if (!caja.activa) throw cajaInactiva();

    const activas = await this.sucursales.sucursalesActivas(actor.negocioId);
    if (!activas.some((sucursal) => sucursal.id === caja.sucursalId)) throw sucursalInactiva();

    // R3: el empleado abre caja solo durante su turno; el administrador, siempre.
    if (actor.rol === "EMPLEADO" && !(await this.turnos.tieneTurnoVigente(actor.usuarioId, caja.sucursalId, ahora))) {
      throw fueraDeTurno();
    }

    // R2: se verifica antes para dar un mensaje claro; el índice único de la base cubre las carreras.
    if (await this.cajas.sesionAbiertaDeUsuario(actor.negocioId, actor.usuarioId)) throw sesionYaAbierta();
    if (await this.cajas.sesionAbiertaDeCaja(actor.negocioId, caja.id)) throw cajaOcupada();

    const id = await this.cajas.abrirSesion(actor.negocioId, {
      cajaId: caja.id,
      usuarioId: actor.usuarioId,
      fondoInicial,
    });

    const sesion = await this.cajas.buscarSesion(actor.negocioId, id);
    return vistaSesion(sesion!, []);
  }
}
