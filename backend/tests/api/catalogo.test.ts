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

    const respuesta = await adminA.post("/api/v1/productos").send({
      ubicacionId: escenario.negocioA.tiendaId,
      nombre: "Torta de lúcuma",
      categoriaId: escenario.categoriaA,
      precio: 70,
      stockMinimo: 2,
    });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body).toMatchObject({ codigoBarras: null, perecible: true, activo: true });
  });

  it("encuentra un producto envasado por su código (CA-03.2, CA-06.2)", async () => {
    const adminA = await ingresar("admin@a.pe");
    await adminA.post("/api/v1/productos").send({
      ubicacionId: escenario.negocioA.tiendaId,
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

    await adminA
      .post("/api/v1/productos")
      .send({ ubicacionId: escenario.negocioA.tiendaId, ...producto, nombre: "Primero" });
    const respuesta = await adminA
      .post("/api/v1/productos")
      .send({ ubicacionId: escenario.negocioA.tiendaId, ...producto, nombre: "Segundo" });

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.error.codigo).toBe("CODIGO_EN_USO");
  });

  it("busca sin importar tildes ni mayúsculas, con paginación (CA-06.1)", async () => {
    const adminA = await ingresar("admin@a.pe");
    for (const nombre of ["Torta de lúcuma", "Torta de chocolate", "Pie de limón"]) {
      await adminA.post("/api/v1/productos").send({
        ubicacionId: escenario.negocioA.tiendaId,
        nombre,
        categoriaId: escenario.categoriaA,
        precio: 10,
      });
    }

    const respuesta = await adminA.get("/api/v1/productos?buscar=LUCUMA&porPagina=1");

    expect(respuesta.body).toMatchObject({ total: 1, pagina: 1, totalPaginas: 1 });
    expect(respuesta.body.datos[0].nombre).toBe("Torta de lúcuma");
  });

  it("guarda una foto válida y rechaza otro formato (CA-03.4)", async () => {
    const adminA = await ingresar("admin@a.pe");
    const { body: producto } = await adminA.post("/api/v1/productos").send({
      ubicacionId: escenario.negocioA.tiendaId,
      nombre: "Wawa",
      categoriaId: escenario.categoriaA,
      precio: 8,
    });

    const valida = await adminA.put(`/api/v1/productos/${producto.id}/foto`).attach("foto", PNG, "wawa.png");
    expect(valida.body.tieneFoto).toBe(true);

    const foto = await adminA.get(`/api/v1/productos/${producto.id}/foto`);
    expect(foto.headers["content-type"]).toBe("image/png");

    const invalida = await adminA
      .put(`/api/v1/productos/${producto.id}/foto`)
      .attach("foto", Buffer.from("<svg/>"), "falsa.png");
    expect(invalida.status).toBe(422);
  });

  it("un producto desactivado no aparece en la búsqueda (CA-03.5)", async () => {
    const adminA = await ingresar("admin@a.pe");
    const { body: producto } = await adminA.post("/api/v1/productos").send({
      ubicacionId: escenario.negocioA.tiendaId,
      nombre: "Keke",
      categoriaId: escenario.categoriaA,
      precio: 5,
    });

    await adminA.patch(`/api/v1/productos/${producto.id}`).send({ activo: false });
    const respuesta = await adminA.get("/api/v1/productos?buscar=keke");

    expect(respuesta.body.total).toBe(0);
  });

  it("aísla el catálogo entre negocios (AC04)", async () => {
    const adminA = await ingresar("admin@a.pe");
    const adminB = await ingresar("admin@b.pe");
    const { body: producto } = await adminA.post("/api/v1/productos").send({
      ubicacionId: escenario.negocioA.tiendaId,
      nombre: "Secreto",
      categoriaId: escenario.categoriaA,
      precio: 9,
    });

    expect((await adminB.get(`/api/v1/productos/${producto.id}`)).status).toBe(404);
    expect((await adminB.get("/api/v1/productos")).body.total).toBe(0);
  });

  it("sin permiso catalogo.gestionar el empleado no crea productos", async () => {
    const empleado = await ingresar("empleado@a.pe");

    const respuesta = await empleado.post("/api/v1/productos").send({
      ubicacionId: escenario.negocioA.tiendaId,
      nombre: "No",
      categoriaId: escenario.categoriaA,
      precio: 1,
    });

    expect(respuesta.status).toBe(403);
  });

  it("cada tienda tiene su propio catálogo y el mismo código puede repetirse en otra", async () => {
    const adminA = await ingresar("admin@a.pe");
    const { tiendaId, otraTiendaId } = escenario.negocioA;
    const gaseosa = { categoriaId: escenario.categoriaA, precio: 3, codigoBarras: "7750182000017" };

    const enCentro = await adminA
      .post("/api/v1/productos")
      .send({ ...gaseosa, ubicacionId: tiendaId, nombre: "Gaseosa" });
    const enOtra = await adminA
      .post("/api/v1/productos")
      .send({ ...gaseosa, ubicacionId: otraTiendaId, nombre: "Gaseosa" });

    expect(enCentro.status).toBe(201);
    expect(enOtra.status).toBe(201);
    expect(enCentro.body.ubicacionId).toBe(tiendaId);

    const listaCentro = await adminA.get("/api/v1/productos").query({ ubicacionId: tiendaId });
    expect(listaCentro.body.datos.map((p: { id: string }) => p.id)).toEqual([enCentro.body.id]);

    const porCodigo = await adminA
      .get("/api/v1/productos/codigo/7750182000017")
      .query({ ubicacionId: otraTiendaId });
    expect(porCodigo.body.id).toBe(enOtra.body.id);

    // Cada categoría cuenta solo los productos de la tienda consultada.
    const categorias = await adminA.get("/api/v1/categorias").query({ ubicacionId: otraTiendaId });
    expect(categorias.body.datos[0].productos).toBe(1);

    // Editar el código a uno que ya usa otro producto de la misma tienda no procede.
    const segundo = await adminA
      .post("/api/v1/productos")
      .send({ categoriaId: escenario.categoriaA, precio: 2, ubicacionId: tiendaId, nombre: "Agua" });
    const choque = await adminA
      .patch(`/api/v1/productos/${segundo.body.id}`)
      .send({ codigoBarras: "7750182000017" });
    expect(choque.body.error.codigo).toBe("CODIGO_EN_USO");
  });

  it("no registra en una ubicación ajena; el empleado solo en las tiendas de su sucursal", async () => {
    const adminA = await ingresar("admin@a.pe");
    const ajena = await adminA.post("/api/v1/productos").send({
      ubicacionId: escenario.negocioB.tiendaId,
      nombre: "Pan",
      categoriaId: escenario.categoriaA,
      precio: 1,
    });
    expect(ajena.status).toBe(404);

    await prisma.usuario.update({
      where: { email: "empleado@a.pe" },
      data: { permisos: { push: "catalogo.gestionar" } },
    });
    const empleado = await ingresar("empleado@a.pe");
    const datos = { nombre: "Alfajor", categoriaId: escenario.categoriaA, precio: 2 };

    const enSuTienda = await empleado
      .post("/api/v1/productos")
      .send({ ...datos, ubicacionId: escenario.negocioA.tiendaId });
    const enOtraTienda = await empleado
      .post("/api/v1/productos")
      .send({ ...datos, ubicacionId: escenario.negocioA.otraTiendaId });

    expect(enSuTienda.status).toBe(201);
    expect(enOtraTienda.status).toBe(404);
  });
});
