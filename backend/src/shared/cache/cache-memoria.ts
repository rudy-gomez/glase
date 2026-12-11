import type { Cache } from "./cache";

/**
 * Caché en memoria con vencimiento (TTL), por réplica de la API.
 *
 * Estrategia (EQ-01): se guardan solo lecturas frecuentes que toleran unos segundos
 * de retraso, como la búsqueda del catálogo. Nunca existencias, ventas ni caja.
 * Cada escritura del negocio borra sus entradas en esta réplica; las demás réplicas
 * se actualizan al vencer el TTL. Con Redis activo es el primer nivel y dura 5 s.
 */
export class CacheMemoria implements Cache {
  private readonly entradas = new Map<string, { valor: unknown; vence: number }>();

  constructor(
    private readonly ttlMs: number,
    private readonly maximoEntradas = 5_000,
    private readonly ahora: () => number = Date.now,
  ) {}

  /** Devuelve el valor guardado o lo carga, lo guarda y lo devuelve. */
  async obtener<T>(clave: string, cargar: () => Promise<T>): Promise<T> {
    const entrada = this.entradas.get(clave);
    if (entrada && entrada.vence > this.ahora()) return entrada.valor as T;

    const valor = await cargar();

    // Límite de memoria: si se llena, se descarta la entrada más antigua.
    if (this.entradas.size >= this.maximoEntradas) {
      const masAntigua = this.entradas.keys().next().value;
      if (masAntigua !== undefined) this.entradas.delete(masAntigua);
    }

    this.entradas.set(clave, { valor, vence: this.ahora() + this.ttlMs });
    return valor;
  }

  /** Borra las entradas cuya clave empieza con el prefijo (por ejemplo, un negocio). */
  invalidar(prefijo: string): void {
    for (const clave of this.entradas.keys()) {
      if (clave.startsWith(prefijo)) this.entradas.delete(clave);
    }
  }

  get tamano(): number {
    return this.entradas.size;
  }
}
