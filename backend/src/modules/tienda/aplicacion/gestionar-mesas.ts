import { generarCodigoMesa } from "../dominio/codigo";
import { mesaDuplicada, mesaNoEncontrada, sucursalNoValida } from "../dominio/errores";
import type { ConfigurarTienda } from "./configurar-tienda";
import type { MesaRepository, SucursalesTienda } from "./puertos";

/** Mesas de cada sucursal con su QR fijo. Regenerar el código invalida el QR anterior. */
export class GestionarMesas {
  constructor(
    private readonly mesas: MesaRepository,
    private readonly sucursales: SucursalesTienda,
    private readonly tienda: ConfigurarTienda,
  ) {}

  async listar(negocioId: string, sucursalId?: string) {
    await this.tienda.exigirHabilitada(negocioId);
    return this.mesas.listar(negocioId, sucursalId ? [sucursalId] : undefined);
  }

  async crear(negocioId: string, datos: { sucursalId: string; nombre: string }) {
    await this.tienda.exigirHabilitada(negocioId);
    const activas = await this.sucursales.sucursalesActivas(negocioId);
    if (!activas.some((s) => s.id === datos.sucursalId)) throw sucursalNoValida();
    if (await this.mesas.nombreEnUso(datos.sucursalId, datos.nombre)) throw mesaDuplicada();

    return this.mesas.crear(negocioId, { ...datos, codigo: generarCodigoMesa() });
  }

  async editar(negocioId: string, id: string, cambios: { nombre?: string; activa?: boolean }) {
    const mesa = await this.exigirMesa(negocioId, id);
    if (cambios.nombre && (await this.mesas.nombreEnUso(mesa.sucursalId, cambios.nombre, id))) {
      throw mesaDuplicada();
    }
    return this.mesas.actualizar(negocioId, id, cambios);
  }

  async regenerarCodigo(negocioId: string, id: string) {
    await this.exigirMesa(negocioId, id);
    return this.mesas.actualizar(negocioId, id, { codigo: generarCodigoMesa() });
  }

  private async exigirMesa(negocioId: string, id: string) {
    await this.tienda.exigirHabilitada(negocioId);
    const mesa = await this.mesas.buscar(negocioId, id);
    if (!mesa) throw mesaNoEncontrada();
    return mesa;
  }
}
