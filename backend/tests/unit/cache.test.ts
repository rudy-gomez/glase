import { describe, expect, it, vi } from "vitest";
import { CacheMemoria } from "../../src/shared/cache/cache-memoria";

describe("Caché en memoria (estrategia de caché, EQ-01)", () => {
  it("guarda el valor y no vuelve a consultar mientras no vence", async () => {
    let ahora = 0;
    const cache = new CacheMemoria(30_000, 100, () => ahora);
    const cargar = vi.fn(async () => "productos");

    await cache.obtener("negocio-a:productos", cargar);
    ahora = 29_999;
    await cache.obtener("negocio-a:productos", cargar);

    expect(cargar).toHaveBeenCalledTimes(1);
  });

  it("vuelve a consultar cuando vence el TTL", async () => {
    let ahora = 0;
    const cache = new CacheMemoria(30_000, 100, () => ahora);
    const cargar = vi.fn(async () => "productos");

    await cache.obtener("clave", cargar);
    ahora = 30_000;
    await cache.obtener("clave", cargar);

    expect(cargar).toHaveBeenCalledTimes(2);
  });

  it("invalida solo las entradas del negocio indicado", async () => {
    const cache = new CacheMemoria(30_000);
    await cache.obtener("negocio-a:productos", async () => 1);
    await cache.obtener("negocio-a:categorias", async () => 2);
    await cache.obtener("negocio-b:productos", async () => 3);

    cache.invalidar("negocio-a:");

    expect(cache.tamano).toBe(1);
  });

  it("con TTL 0 no guarda nada (modo de pruebas)", async () => {
    const cache = new CacheMemoria(0);
    const cargar = vi.fn(async () => "x");

    await cache.obtener("clave", cargar);
    await cache.obtener("clave", cargar);

    expect(cargar).toHaveBeenCalledTimes(2);
  });

  it("respeta el máximo de entradas descartando la más antigua", async () => {
    const cache = new CacheMemoria(30_000, 2);
    await cache.obtener("a", async () => 1);
    await cache.obtener("b", async () => 2);
    await cache.obtener("c", async () => 3);

    expect(cache.tamano).toBe(2);
  });
});
