/** Contrato de la caché: quien la usa no sabe si guarda en memoria, en Redis o en ambos. */
export interface Cache {
  /** Devuelve el valor guardado o lo carga, lo guarda y lo devuelve. */
  obtener<T>(clave: string, cargar: () => Promise<T>): Promise<T>;
  /** Borra las entradas de un negocio; el prefijo es `negocioId:`. */
  invalidar(prefijo: string): void | Promise<void>;
}
