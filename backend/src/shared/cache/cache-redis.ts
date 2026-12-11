import { Redis } from "ioredis";
import type { Cache } from "./cache";

/** Lo único que se usa de Redis; permite probar la caché sin un servidor. */
export type ClienteRedis = Pick<Redis, "hget" | "multi" | "del" | "status">;

/**
 * Caché compartida por todas las réplicas de la API (Redis en Upstash).
 *
 * Cada negocio tiene su propio hash, `glase:catalogo:<negocioId>`, con una entrada por consulta:
 * los datos de un negocio nunca se mezclan con los de otro, y borrar la caché de un negocio
 * es borrar una sola clave. El hash completo vence a los `ttlMs` de su primera entrada.
 *
 * Si Redis falla o tarda, se consulta la base de datos: la caché nunca detiene el sistema.
 */
export class CacheRedis implements Cache {
  constructor(
    private readonly redis: ClienteRedis,
    private readonly ttlMs: number,
  ) {}

  get conectada(): boolean {
    return this.redis.status === "ready";
  }

  async obtener<T>(clave: string, cargar: () => Promise<T>): Promise<T> {
    const [hash, campo] = separar(clave);

    const guardado = await this.redis.hget(hash, campo).catch(() => null);
    if (guardado !== null) return JSON.parse(guardado) as T;

    const valor = await cargar();

    // No se espera a Redis para responder: guardar es una mejora, no un requisito.
    void this.redis
      .multi()
      .hset(hash, campo, JSON.stringify(valor))
      .pexpire(hash, this.ttlMs, "NX")
      .exec()
      .catch(() => undefined);
    return valor;
  }

  async invalidar(prefijo: string): Promise<void> {
    await this.redis.del(separar(prefijo)[0]).catch(() => undefined);
  }
}

/** "negocio-a:productos:..." → ["glase:catalogo:negocio-a", "productos:..."] */
function separar(clave: string): [hash: string, campo: string] {
  const corte = clave.indexOf(":");
  return [`glase:catalogo:${clave.slice(0, corte)}`, clave.slice(corte + 1)];
}

export function conectarRedis(url: string): Redis {
  const redis = new Redis(url, {
    // Ante un corte, falla de inmediato y se usa la base de datos en vez de hacer esperar al cajero.
    enableOfflineQueue: false,
    maxRetriesPerRequest: 0,
    commandTimeout: 1_000,
    retryStrategy: (intento) => Math.min(intento * 500, 10_000),
  });
  redis.on("ready", () => console.log("Caché compartida: Redis conectado"));
  redis.on("error", (error: NodeJS.ErrnoException) =>
    console.error(`Caché compartida: Redis no responde (${error.code ?? error.name})`),
  );
  return redis;
}
