import type { Cache } from "./cache";

/**
 * Busca primero en la memoria de la réplica y después en la caché compartida.
 * La memoria evita un viaje por red en cada búsqueda; Redis evita que cada réplica
 * repita la misma consulta a la base de datos.
 */
export class CacheDosNiveles implements Cache {
  constructor(
    private readonly cercana: Cache,
    private readonly compartida: Cache,
  ) {}

  obtener<T>(clave: string, cargar: () => Promise<T>): Promise<T> {
    return this.cercana.obtener(clave, () => this.compartida.obtener(clave, cargar));
  }

  /** Primero la compartida: así la memoria no se vuelve a llenar con el dato anterior. */
  async invalidar(prefijo: string): Promise<void> {
    await this.compartida.invalidar(prefijo);
    await this.cercana.invalidar(prefijo);
  }
}
