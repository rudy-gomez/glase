import { recortar } from "../../../shared/dominio/texto";
import { nombreUbicacionEnUso } from "../dominio/errores";
import type { Ubicacion, UbicacionRepository } from "./puertos";

/** CA-02.3: registra un almacén o taller del negocio, sin sucursal (R4). */
export class RegistrarUbicacion {
  constructor(private readonly ubicaciones: UbicacionRepository) {}

  async ejecutar(negocioId: string, datos: { nombre: string }): Promise<Ubicacion> {
    const nombre = recortar(datos.nombre);

    if (await this.ubicaciones.nombreEnUso(negocioId, nombre)) {
      throw nombreUbicacionEnUso();
    }

    return this.ubicaciones.crearAlmacen(negocioId, nombre);
  }
}
