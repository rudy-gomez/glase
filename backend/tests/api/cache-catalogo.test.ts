import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { crearApp } from "../../src/app";
import { ImagenesLocal } from "../../src/modules/catalogo";
import { type Escenario, PASSWORD, prepararEscenario, prisma } from "./entorno";

// Una instancia de la API con la caché activa (las demás pruebas la desactivan).
const appConCache = crearApp(prisma, {
  produccion: false,
  corsOrigins: ["http://localhost:3000"],
  almacenImagenes: new ImagenesLocal(mkdtempSync(join(tmpdir(), "glase-fotos-"))),
  cacheCatalogoMs: 30_000,
});

let escenario: Escenario;

async function ingresarConCache() {
  const agente = request.agent(appConCache);
  await agente.post("/api/v1/auth/login").send({ email: "admin@a.pe", password: PASSWORD });
  return agente;
}

beforeEach(async () => {
  escenario = await prepararEscenario();
});

afterAll(() => prisma.$disconnect());

describe("API · Catálogo · estrategia de caché (EQ-01)", () => {
  it("la búsqueda se sirve de la caché y cada escritura del negocio la renueva", async () => {
    const adminA = await ingresarConCache();
    const producto = { categoriaId: escenario.categoriaA, precio: 10, perecible: false };

    await adminA
      .post("/api/v1/productos")
      .send({ ubicacionId: escenario.negocioA.tiendaId, ...producto, nombre: "Alfajor" });
    expect((await adminA.get("/api/v1/productos")).body.total).toBe(1);

    // Un cambio hecho por fuera de la API no se ve mientras la entrada no vence:
    // la segunda consulta no llegó a la base de datos.
    await prisma.producto.updateMany({
      where: { nombre: "Alfajor" },
      data: { nombre: "Alfajor (fuera de la API)" },
    });
    expect((await adminA.get("/api/v1/productos")).body.datos[0].nombre).toBe("Alfajor");

    // Una escritura por la API invalida la caché del negocio: la búsqueda ya ve todo.
    await adminA
      .post("/api/v1/productos")
      .send({ ubicacionId: escenario.negocioA.tiendaId, ...producto, nombre: "Galleta" });
    const { body } = await adminA.get("/api/v1/productos");
    expect(body.total).toBe(2);
    expect(body.datos.map((p: { nombre: string }) => p.nombre)).toContain("Alfajor (fuera de la API)");
  });

  it("la caché de un negocio no se mezcla con la de otro (AC04)", async () => {
    const adminA = await ingresarConCache();
    await adminA
      .post("/api/v1/productos")
      .send({
        ubicacionId: escenario.negocioA.tiendaId,
        categoriaId: escenario.categoriaA,
        precio: 10,
        perecible: false,
        nombre: "Solo de A",
      });
    await adminA.get("/api/v1/productos");

    const adminB = request.agent(appConCache);
    await adminB.post("/api/v1/auth/login").send({ email: "admin@b.pe", password: PASSWORD });

    expect((await adminB.get("/api/v1/productos")).body.total).toBe(0);
  });
});
