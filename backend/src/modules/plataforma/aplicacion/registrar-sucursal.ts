import { recortar } from "../../../shared/dominio/texto";
import { negocioNoEncontrado, nombreSucursalEnUso, sucursalNoEncontrada } from "../dominio/errores";
import { nombreDeTienda, verificarCupoDeSucursales } from "../dominio/negocio";
import type { NegocioRepository, Sucursal, SucursalRepository } from "./puertos";

/** CA-02.1 y CA-02.2: registra una sucursal con su ubicación de tienda. */
export class RegistrarSucursal {
  constructor(
    private readonly negocios: NegocioRepository,
    private readonly sucursales: SucursalRepository,
  ) {}

  async ejecutar(negocioId: string, datos: { nombre: string; direccion?: string }): Promise<Sucursal> {
    const negocio = await this.negocios.buscar(negocioId);
    if (!negocio) throw negocioNoEncontrado();

    verificarCupoDeSucursales(await this.sucursales.contar(negocioId), negocio.limiteSucursales);

    const nombre = recortar(datos.nombre);
    if (await this.sucursales.nombreEnUso(negocioId, nombre)) {
      throw nombreSucursalEnUso();
    }

    return this.sucursales.crearConTienda(negocioId, {
      nombre,
      direccion: datos.direccion ? recortar(datos.direccion) : undefined,
      nombreTienda: nombreDeTienda(nombre),
    });
  }
}

/** Edita o desactiva una sucursal; su historial se conserva (R6). */
export class EditarSucursal {
  constructor(private readonly sucursales: SucursalRepository) {}

  async ejecutar(
    negocioId: string,
    id: string,
    cambios: { nombre?: string; direccion?: string; activa?: boolean },
  ): Promise<Sucursal> {
    if (!(await this.sucursales.buscar(negocioId, id))) {
      throw sucursalNoEncontrada();
    }

    const nombre = cambios.nombre ? recortar(cambios.nombre) : undefined;
    if (nombre && (await this.sucursales.nombreEnUso(negocioId, nombre, id))) {
      throw nombreSucursalEnUso();
    }

    return this.sucursales.actualizar(negocioId, id, {
      ...cambios,
      nombre,
      nombreTienda: nombre ? nombreDeTienda(nombre) : undefined,
    });
  }
}
