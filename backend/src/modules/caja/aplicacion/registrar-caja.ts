import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import { cajaDuplicada, sucursalNoEncontrada } from "../dominio/errores";
import { validarTexto } from "../dominio/sesion-caja";
import type { CajaRepository, SucursalesConsulta } from "./puertos";

/** CA-06.1: el administrador registra una caja en una sucursal activa de su negocio. */
export class RegistrarCaja {
  constructor(
    private readonly cajas: CajaRepository,
    private readonly sucursales: SucursalesConsulta,
  ) {}

  async ejecutar(actor: ActorDeNegocio, datos: { sucursalId: string; nombre: string }) {
    const nombre = validarTexto(datos.nombre, "nombre", 2, 40);

    const activas = await this.sucursales.sucursalesActivas(actor.negocioId);
    if (!activas.some((sucursal) => sucursal.id === datos.sucursalId)) throw sucursalNoEncontrada();

    if (await this.cajas.existeNombre(actor.negocioId, datos.sucursalId, nombre)) throw cajaDuplicada();

    return this.cajas.crearCaja(actor.negocioId, datos.sucursalId, nombre);
  }
}
