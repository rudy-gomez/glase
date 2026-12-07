import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { type Escenario, ingresar, prepararEscenario, prisma } from "./entorno";

let escenario: Escenario;

beforeEach(async () => {
  escenario = await prepararEscenario();
});

afterAll(() => prisma.$disconnect());

// Firma PNG mínima válida para la prueba de foto.
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");

describe("API · Catálogo", () => {
  it("registra un producto artesanal sin código de barras (CA-03.1, CA-03.3)", async () => {
    const adminA = await ingresar("admin@a.pe");

    const respuesta = await adminA
      .post("/api/v1/productos")
      .send({ nombre: "Torta de lúcuma", categoriaId: escenario.categoriaA, precio: 70, stockMinimo: 2 });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body).toMatchObject({ codigoBarras: null, perecible: true, activo: true });
  });

  it("encuentra un producto envasado por su código (CA-03.2, CA-06.2)", async () => {
    const adminA = await ingresar("admin@a.pe");
    await adminA.post("/api/v1/productos").send({
      nombre: "Gaseosa 500 ml",
      categoriaId: escenario.categoriaA,
      precio: 3.5,
      codigoBarras: "7750182000017",
      perecible: false,
    });

    const respuesta = await adminA.get("/api/v1/productos/codigo/775-0182-000017");

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.nombre).toBe("Gaseosa 500 ml");
  });

  it("no repite un código de barras dentro del negocio (CA-03.2)", async () => {
    const adminA = await ingresar("admin@a.pe");
    const producto = { categoriaId: escenario.categoriaA, precio: 3, codigoBarras: "7750182000017" };

    await adminA.post("/api/v1/productos").send({ ...producto, nombre: "Primero" });
    const respuesta = await adminA.post("/api/v1/productos").send({ ...producto, nombre: "Segundo" });

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.error.codigo).toBe("CODIGO_EN_USO");
  });

  it("busca sin importar tildes ni mayúsculas, con paginación (CA-06.1)", async () => {
    const adminA = await ingresar("admin@a.pe");
    for (const nombre of ["Torta de lúcuma", "Torta de chocolate", "Pie de limón"]) {
      await adminA.post("/api/v1/productos").send({ nombre, categoriaId: escenario.categoriaA, precio: 10 });
    }

    const respuesta = await adminA.get("/api/v1/productos?buscar=LUCUMA&porPagina=1");

    expect(respuesta.body).toMatchObject({ total: 1, pagina: 1, totalPaginas: 1 });
    expect(respuesta.body.datos[0].nombre).toBe("Torta de lúcuma");
  });

  it("guarda una foto válida y rechaza otro formato (CA-03.4)", async () => {
    const adminA = await ingresar("admin@a.pe");
    const { body: producto } = await adminA
      .post("/api/v1/productos")
      .send({ nombre: "Wawa", categoriaId: escenario.categoriaA, precio: 8 });

    const valida = await adminA.put(`/api/v1/productos/${producto.id}/foto`).attach("foto", PNG, "wawa.png");
    expect(valida.body.tieneFoto).toBe(true);

    const foto = await adminA.get(`/api/v1/productos/${producto.id}/foto`);
    expect(foto.headers["content-type"]).toBe("image/png");

    const invalida = await adminA
      .put(`/api/v1/productos/${producto.id}/foto`)
      .attach("foto", Buffer.from("<svg/>"), "falsa.png");
    expect(invalida.status).toBe(422);
  });

  it("guarda hasta 4 fotos extra en la galería y permite quitarlas", async () => {
    const adminA = await ingresar("admin@a.pe");
    const adminB = await ingresar("admin@b.pe");
    const { body: producto } = await adminA
      .post("/api/v1/productos")
      .send({ nombre: "Torta helada", categoriaId: escenario.categoriaA, precio: 45 });
    expect(producto.galeria).toEqual([]);

    let ultima = producto;
    for (let i = 0; i < 4; i++) {
      const subida = await adminA.post(`/api/v1/productos/${producto.id}/fotos`).attach("foto", PNG, "torta.png");
      expect(subida.status).toBe(201);
      ultima = subida.body;
    }
    expect(ultima.galeria).toHaveLength(4);

    const llena = await adminA.post(`/api/v1/productos/${producto.id}/fotos`).attach("foto", PNG, "otra.png");
    expect(llena.status).toBe(409);
    expect(llena.body.error.codigo).toBe("GALERIA_LLENA");

    const [primera, segunda] = ultima.galeria;
    const foto = await adminA.get(`/api/v1/productos/${producto.id}/fotos/${segunda}`);
    expect(foto.headers["content-type"]).toBe("image/png");
    // Otro negocio no ve las fotos.
    expect((await adminB.get(`/api/v1/productos/${producto.id}/fotos/${segunda}`)).status).toBe(404);

    const sinPrimera = await adminA.delete(`/api/v1/productos/${producto.id}/fotos/${primera}`);
    expect(sinPrimera.body.galeria).toHaveLength(3);
    expect(sinPrimera.body.galeria[0]).toBe(segunda);
    expect((await adminA.delete(`/api/v1/productos/${producto.id}/fotos/${primera}`)).status).toBe(404);
  });

  it("un producto desactivado no aparece en la búsqueda (CA-03.5)", async () => {
    const adminA = await ingresar("admin@a.pe");
    const { body: producto } = await adminA
      .post("/api/v1/productos")
      .send({ nombre: "Keke", categoriaId: escenario.categoriaA, precio: 5 });

    await adminA.patch(`/api/v1/productos/${producto.id}`).send({ activo: false });
    const respuesta = await adminA.get("/api/v1/productos?buscar=keke");

    expect(respuesta.body.total).toBe(0);
  });

  it("aísla el catálogo entre negocios (AC04)", async () => {
    const adminA = await ingresar("admin@a.pe");
    const adminB = await ingresar("admin@b.pe");
    const { body: producto } = await adminA
      .post("/api/v1/productos")
      .send({ nombre: "Secreto", categoriaId: escenario.categoriaA, precio: 9 });

    expect((await adminB.get(`/api/v1/productos/${producto.id}`)).status).toBe(404);
    expect((await adminB.get("/api/v1/productos")).body.total).toBe(0);
  });

  it("sin permiso catalogo.gestionar el empleado no crea productos", async () => {
    const empleado = await ingresar("empleado@a.pe");

    const respuesta = await empleado
      .post("/api/v1/productos")
      .send({ nombre: "No", categoriaId: escenario.categoriaA, precio: 1 });

    expect(respuesta.status).toBe(403);
  });
});
