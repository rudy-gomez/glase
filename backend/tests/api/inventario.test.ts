import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { fechaEnLima, sumarDias } from "../../src/shared/dominio/fechas";
import { type Escenario, ingresar, prepararEscenario, prisma } from "./entorno";

let escenario: Escenario;
let tortaId: string;
let gaseosaId: string;

const hoy = () => fechaEnLima(new Date());

beforeEach(async () => {
  escenario = await prepararEscenario();
  const base = {
    negocioId: escenario.negocioA.id,
    ubicacionId: escenario.negocioA.tiendaId,
    categoriaId: escenario.categoriaA,
  };

  tortaId = (
    await prisma.producto.create({
      data: { ...base, nombre: "Torta", nombreBusqueda: "torta", precio: 60, stockMinimo: 5 },
    })
  ).id;

  gaseosaId = (
    await prisma.producto.create({
      data: { ...base, nombre: "Gaseosa", nombreBusqueda: "gaseosa", precio: 3, perecible: false },
    })
  ).id;
});

afterAll(() => prisma.$disconnect());

/** Ingresa un lote por la API y devuelve el agente usado. */
async function ingresarLote(cantidad: number, diasParaVencer: number) {
  const adminA = await ingresar("admin@a.pe");
  const respuesta = await adminA.post("/api/v1/inventario/ingresos").send({
    ubicacionId: escenario.negocioA.tiendaId,
    productoId: tortaId,
    cantidad,
    vencimiento: sumarDias(hoy(), diasParaVencer),
  });

  expect(respuesta.status).toBe(201);
  return adminA;
}

describe("API · Inventario · ingresos", () => {
  it("crea un lote y un movimiento con responsable (CA-04.3)", async () => {
    const adminA = await ingresarLote(10, 2);

    const { body } = await adminA.get(
      `/api/v1/inventario/movimientos?ubicacionId=${escenario.negocioA.tiendaId}`,
    );

    expect(body.datos[0]).toMatchObject({ tipo: "INGRESO", cantidad: 10, responsable: "Admin A" });
  });

  it("exige vencimiento para perecibles (CA-04.4)", async () => {
    const adminA = await ingresar("admin@a.pe");

    const respuesta = await adminA
      .post("/api/v1/inventario/ingresos")
      .send({ ubicacionId: escenario.negocioA.tiendaId, productoId: tortaId, cantidad: 3 });

    expect(respuesta.body.error.codigo).toBe("VENCIMIENTO_REQUERIDO");
  });

  it("acepta no perecibles sin fecha", async () => {
    const adminA = await ingresar("admin@a.pe");

    const respuesta = await adminA
      .post("/api/v1/inventario/ingresos")
      .send({ ubicacionId: escenario.negocioA.tiendaId, productoId: gaseosaId, cantidad: 24 });

    expect(respuesta.status).toBe(201);
  });
});

describe("API · Inventario · mermas y ajustes", () => {
  it("descuenta por FEFO y registra un movimiento por lote (CA-04.5)", async () => {
    await ingresarLote(4, 3);
    const adminA = await ingresarLote(4, 1);

    const respuesta = await adminA.post("/api/v1/inventario/mermas").send({
      ubicacionId: escenario.negocioA.tiendaId,
      productoId: tortaId,
      cantidad: 5,
      motivo: "Caída en vitrina",
    });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.movimientos.map((m: { cantidad: number }) => m.cantidad)).toEqual([-4, -1]);

    const lotes = await prisma.lote.findMany({ orderBy: { vencimiento: "asc" } });
    expect(lotes.map((l) => l.cantidad)).toEqual([0, 3]);
  });

  it("rechaza una merma mayor al stock sin cambiar nada (CA-04.6)", async () => {
    const adminA = await ingresarLote(3, 2);

    const respuesta = await adminA.post("/api/v1/inventario/mermas").send({
      ubicacionId: escenario.negocioA.tiendaId,
      productoId: tortaId,
      cantidad: 5,
      motivo: "Prueba",
    });

    expect(respuesta.status).toBe(422);
    expect((await prisma.lote.findFirst())?.cantidad).toBe(3);
    expect(await prisma.movimiento.count({ where: { tipo: "MERMA" } })).toBe(0);
  });

  it("ajusta en positivo y en negativo con motivo (CA-04.7)", async () => {
    const adminA = await ingresarLote(10, 2);
    const ajuste = (cantidad: number) =>
      adminA.post("/api/v1/inventario/ajustes").send({
        ubicacionId: escenario.negocioA.tiendaId,
        productoId: tortaId,
        cantidad,
        vencimiento: sumarDias(hoy(), 2),
        motivo: "Conteo de cierre",
      });

    expect((await ajuste(2)).status).toBe(201);
    expect((await ajuste(-5)).status).toBe(201);

    const { body } = await adminA.get(
      `/api/v1/inventario/existencias?ubicacionId=${escenario.negocioA.tiendaId}`,
    );
    const torta = body.datos.find((e: { producto: { id: string } }) => e.producto.id === tortaId);
    expect(torta.disponible).toBe(7);
  });

  it("dos mermas simultáneas del último stock: solo una se acepta (AC06)", async () => {
    const adminA = await ingresarLote(3, 2);
    const merma = () =>
      adminA.post("/api/v1/inventario/mermas").send({
        ubicacionId: escenario.negocioA.tiendaId,
        productoId: tortaId,
        cantidad: 3,
        motivo: "Concurrencia",
      });

    const estados = (await Promise.all([merma(), merma()])).map((r) => r.status).sort();

    expect(estados).toEqual([201, 422]);
    expect((await prisma.lote.findFirst())?.cantidad).toBe(0);
  });
});

describe("API · Inventario · vencimientos", () => {
  it("separa el stock vencido del disponible y lo da de baja (CA-13.2, CA-13.3)", async () => {
    const lote = await prisma.lote.create({
      data: {
        negocioId: escenario.negocioA.id,
        productoId: tortaId,
        ubicacionId: escenario.negocioA.tiendaId,
        vencimiento: new Date(`${sumarDias(hoy(), -1)}T00:00:00Z`),
        cantidadInicial: 2,
        cantidad: 2,
      },
    });
    const adminA = await ingresarLote(3, 2);
    const url = `/api/v1/inventario/existencias?ubicacionId=${escenario.negocioA.tiendaId}`;

    const antes = (await adminA.get(url)).body.datos.find(
      (e: { producto: { id: string } }) => e.producto.id === tortaId,
    );
    expect(antes).toMatchObject({ existencia: 5, disponible: 3, vencido: 2, estado: "BAJO_MINIMO" });

    const baja = await adminA.post(`/api/v1/inventario/lotes/${lote.id}/baja`).send({ motivo: "Vencido" });
    expect(baja.body.movimientos[0]).toMatchObject({ tipo: "BAJA_VENCIMIENTO", cantidad: -2 });
  });

  it("lista los lotes próximos a vencer en orden (CA-13.1)", async () => {
    await ingresarLote(1, 10);
    await ingresarLote(1, 1);
    const adminA = await ingresarLote(1, 0);

    const { body } = await adminA.get(
      `/api/v1/inventario/lotes?ubicacionId=${escenario.negocioA.tiendaId}&vencimiento=POR_VENCER&dias=3`,
    );

    expect(body.datos.map((l: { diasParaVencer: number }) => l.diasParaVencer)).toEqual([0, 1]);
  });
});

describe("API · Inventario · acceso", () => {
  it("el empleado no opera en una sucursal que no tiene asignada", async () => {
    const empleado = await ingresar("empleado@a.pe");

    const respuesta = await empleado.get(
      `/api/v1/inventario/existencias?ubicacionId=${escenario.negocioA.otraTiendaId}`,
    );

    expect(respuesta.status).toBe(404);
  });

  it("sin permiso inventario.ajustar el empleado no ajusta", async () => {
    const empleado = await ingresar("empleado@a.pe");

    const respuesta = await empleado.post("/api/v1/inventario/ajustes").send({
      ubicacionId: escenario.negocioA.tiendaId,
      productoId: tortaId,
      cantidad: 1,
      motivo: "Conteo",
    });

    expect(respuesta.status).toBe(403);
  });

  it("otro negocio no ve ni usa la ubicación (AC04)", async () => {
    const adminB = await ingresar("admin@b.pe");

    const respuesta = await adminB.get(
      `/api/v1/inventario/resumen?ubicacionId=${escenario.negocioA.tiendaId}`,
    );

    expect(respuesta.status).toBe(404);
  });
});

describe("API · Inventario · catálogo por ubicación", () => {
  it("cada tienda solo ve y opera sus propios productos", async () => {
    const adminA = await ingresar("admin@a.pe");
    const { tiendaId, otraTiendaId } = escenario.negocioA;

    const pan = await prisma.producto.create({
      data: {
        negocioId: escenario.negocioA.id,
        ubicacionId: otraTiendaId,
        categoriaId: escenario.categoriaA,
        nombre: "Pan",
        nombreBusqueda: "pan",
        precio: 1,
        perecible: false,
      },
    });

    const enCentro = await adminA.get("/api/v1/inventario/existencias").query({ ubicacionId: tiendaId });
    const enOtra = await adminA.get("/api/v1/inventario/existencias").query({ ubicacionId: otraTiendaId });
    expect(
      enCentro.body.datos.map((e: { producto: { nombre: string } }) => e.producto.nombre).sort(),
    ).toEqual(["Gaseosa", "Torta"]);
    expect(enOtra.body.datos.map((e: { producto: { nombre: string } }) => e.producto.nombre)).toEqual([
      "Pan",
    ]);

    // Un producto de otra tienda no se ingresa ni se merma aquí.
    const ingreso = await adminA
      .post("/api/v1/inventario/ingresos")
      .send({ ubicacionId: tiendaId, productoId: pan.id, cantidad: 5 });
    const merma = await adminA
      .post("/api/v1/inventario/mermas")
      .send({ ubicacionId: tiendaId, productoId: pan.id, cantidad: 1, motivo: "Prueba de tienda" });
    expect(ingreso.status).toBe(404);
    expect(merma.status).toBe(404);
  });
});
