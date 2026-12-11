import { describe, expect, it, vi } from "vitest";
import { CacheDosNiveles } from "../../src/shared/cache/cache-dos-niveles";
import { CacheMemoria } from "../../src/shared/cache/cache-memoria";
import { CacheRedis, type ClienteRedis } from "../../src/shared/cache/cache-redis";

/** Redis de mentira: guarda los hash en memoria y puede simular una caída. */
function redisFalso() {
  const hashes = new Map<string, Map<string, string>>();
  const estado = { caido: false };
  const responder = async <T>(valor: () => T) => {
    if (estado.caido) throw new Error("Redis caído");
    return valor();
  };
  const cliente = {
    get status() {
      return estado.caido ? "reconnecting" : "ready";
    },
    hget: (hash: string, campo: string) => responder(() => hashes.get(hash)?.get(campo) ?? null),
    del: (hash: string) => responder(() => Number(hashes.delete(hash))),
    multi() {
      const pasos: (() => void)[] = [];
      const cadena = {
        hset(hash: string, campo: string, valor: string) {
          pasos.push(() => hashes.set(hash, (hashes.get(hash) ?? new Map()).set(campo, valor)));
          return cadena;
        },
        pexpire: () => cadena,
        exec: () => responder(() => pasos.forEach((paso) => paso())),
      };
      return cadena;
    },
  } as unknown as ClienteRedis;
  return { cliente, hashes, estado };
}

describe("Caché compartida con Redis", () => {
  it("dos réplicas comparten el dato: la segunda no consulta la base", async () => {
    const { cliente } = redisFalso();
    const replica1 = new CacheDosNiveles(new CacheMemoria(5_000), new CacheRedis(cliente, 30_000));
    const replica2 = new CacheDosNiveles(new CacheMemoria(5_000), new CacheRedis(cliente, 30_000));
    const base = vi.fn(async () => ["Torta"]);

    await replica1.obtener("negocio-a:productos", base);

    expect(await replica2.obtener("negocio-a:productos", base)).toEqual(["Torta"]);
    expect(base).toHaveBeenCalledTimes(1);
  });

  it("cada negocio guarda y borra solo lo suyo", async () => {
    const { cliente, hashes } = redisFalso();
    const cache = new CacheRedis(cliente, 30_000);
    await cache.obtener("negocio-a:productos", async () => ["Torta"]);

    expect(await cache.obtener("negocio-b:productos", async () => ["Pan"])).toEqual(["Pan"]);

    await cache.invalidar("negocio-a:");
    expect([...hashes.keys()]).toEqual(["glase:catalogo:negocio-b"]);
  });

  it("al invalidar, la réplica vuelve a consultar la base", async () => {
    const { cliente } = redisFalso();
    const cache = new CacheDosNiveles(new CacheMemoria(5_000), new CacheRedis(cliente, 30_000));
    await cache.obtener("negocio-a:productos", async () => ["Torta"]);

    await cache.invalidar("negocio-a:");

    expect(await cache.obtener("negocio-a:productos", async () => ["Torta", "Pan"])).toHaveLength(2);
  });

  it("si Redis se cae, responde con la base de datos", async () => {
    const { cliente, estado } = redisFalso();
    const cache = new CacheRedis(cliente, 30_000);
    expect(cache.conectada).toBe(true);
    estado.caido = true;

    expect(await cache.obtener("negocio-a:productos", async () => ["Torta"])).toEqual(["Torta"]);
    await expect(cache.invalidar("negocio-a:")).resolves.toBeUndefined();
    expect(cache.conectada).toBe(false);
  });
});
