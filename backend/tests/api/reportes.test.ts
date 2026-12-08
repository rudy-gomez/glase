import { randomUUID } from "node:crypto";
import ExcelJS from "exceljs";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { fechaEnLima, sumarDias } from "../../src/shared/dominio/fechas";
import { type Escenario, ingresar, prepararEscenario, prisma } from "./entorno";

type Agente = Awaited<ReturnType<typeof ingresar>>;

let escenario: Escenario;
let adminA: Agente;
let tortaId: string;
let cafeId: string;

const hoy = () => fechaEnLima(new Date());
const periodo = () => `desde=${sumarDias(hoy(), -1)}&hasta=${hoy()}`;

async function lote(productoId: string, cantidad: number, tiendaId = escenario.negocioA.tiendaId) {
  await prisma.lote.create({
    data: {
      negocioId: escenario.negocioA.id,
      productoId,
      ubicacionId: tiendaId,
      cantidadInicial: cantidad,
      cantidad,
    },
  });
}

function vender(
  lineas: { productoId: string; cantidad: number }[],
  pagos: { metodo: string; importe: number }[],
) {
  return adminA.post("/api/v1/ventas").set("Idempotency-Key", randomUUID()).send({ lineas, pagos });
}

beforeEach(async () => {
  escenario = await prepararEscenario();
  const base = {
    negocioId: escenario.negocioA.id,
    ubicacionId: escenario.negocioA.tiendaId,
    categoriaId: escenario.categoriaA,
    perecible: false,
  };
  tortaId = (
    await prisma.producto.create({ data: { ...base, nombre: "Torta", nombreBusqueda: "torta", precio: 45 } })
  ).id;
  cafeId = (
    await prisma.producto.create({ data: { ...base, nombre: "Café", nombreBusqueda: "cafe", precio: 7.5 } })
  ).id;
  await lote(tortaId, 10);
  await lote(cafeId, 20);

  adminA = await ingresar("admin@a.pe");
  const caja = await adminA
    .post("/api/v1/cajas")
    .send({ sucursalId: escenario.negocioA.sucursalId, nombre: "Caja 1" });
  await adminA.post("/api/v1/caja/sesiones").send({ cajaId: caja.body.id, fondoInicial: 200 });
});

afterAll(() => prisma.$disconnect());

describe("API · Reportes", () => {
  it("resume ventas netas, anuladas, ticket promedio y métodos (CA-08.1, CA-08.3)", async () => {
    await vender([{ productoId: tortaId, cantidad: 2 }], [{ metodo: "EFECTIVO", importe: 100 }]);
    await vender([{ productoId: tortaId, cantidad: 1 }], [{ metodo: "YAPE", importe: 45 }]);
    await vender([{ productoId: cafeId, cantidad: 2 }], [{ metodo: "EFECTIVO", importe: 15 }]);
    const { body: anulada } = await vender(
      [{ productoId: cafeId, cantidad: 1 }],
      [{ metodo: "PLIN", importe: 7.5 }],
    );
    await adminA
      .post(`/api/v1/ventas/${anulada.id}/anulacion`)
      .send({ motivo: "Error de cobro", destino: "REINGRESO" });

    const { status, body } = await adminA.get(`/api/v1/reportes/resumen?${periodo()}`);

    expect(status).toBe(200);
    expect(body.ventas).toEqual({
      cantidad: 3,
      total: 150,
      anuladas: 1,
      totalAnulado: 7.5,
      ticketPromedio: 50,
    });
    // Efectivo: 100 − 10 de vuelto + 15 = 105. El Plin se cobró y devolvió: no aparece.
    expect(body.porMetodo).toEqual([
      { metodo: "EFECTIVO", total: 105 },
      { metodo: "YAPE", total: 45 },
    ]);
  });

  it("muestra cada día del periodo, con 0 los días sin ventas (CA-08.2)", async () => {
    await vender([{ productoId: tortaId, cantidad: 1 }], [{ metodo: "TARJETA", importe: 45 }]);

    const { body } = await adminA.get(`/api/v1/reportes/resumen?${periodo()}`);

    expect(body.porDia).toEqual([
      { fecha: sumarDias(hoy(), -1), cantidad: 0, total: 0 },
      { fecha: hoy(), cantidad: 1, total: 45 },
    ]);
  });

  it("ordena los productos más vendidos y suma las mermas (CA-08.4, CA-08.5)", async () => {
    await vender(
      [
        { productoId: cafeId, cantidad: 4 },
        { productoId: tortaId, cantidad: 1 },
      ],
      [{ metodo: "EFECTIVO", importe: 75 }],
    );
    await adminA
      .post("/api/v1/inventario/mermas")
      .send({
        ubicacionId: escenario.negocioA.tiendaId,
        productoId: tortaId,
        cantidad: 2,
        motivo: "Caída en vitrina",
      });

    const { body } = await adminA.get(`/api/v1/reportes/resumen?${periodo()}`);

    expect(body.productos).toEqual([
      { productoId: cafeId, nombre: "Café", unidades: 4, total: 30 },
      { productoId: tortaId, nombre: "Torta", unidades: 1, total: 45 },
    ]);
    expect(body.mermas).toEqual({ unidades: 2, porProducto: [{ nombre: "Torta", unidades: 2 }] });
  });

  it("filtra por sucursal (CA-08.6)", async () => {
    await vender([{ productoId: tortaId, cantidad: 1 }], [{ metodo: "EFECTIVO", importe: 45 }]);

    const centro = await adminA.get(
      `/api/v1/reportes/resumen?${periodo()}&sucursalId=${escenario.negocioA.sucursalId}`,
    );
    const norte = await adminA.get(
      `/api/v1/reportes/resumen?${periodo()}&sucursalId=${escenario.negocioA.otraSucursalId}`,
    );

    expect(centro.body.ventas.cantidad).toBe(1);
    expect(norte.body.ventas.cantidad).toBe(0);
    expect(norte.body.porMetodo).toEqual([]);

    // La comparativa muestra todas las sucursales, aunque se filtre por una.
    expect(norte.body.porSucursal).toHaveLength(2);
    const [primera, segunda] = norte.body.porSucursal;
    expect(primera).toMatchObject({
      sucursalId: escenario.negocioA.sucursalId,
      cantidad: 1,
      total: 45,
      ticketPromedio: 45,
    });
    expect(segunda).toMatchObject({ sucursalId: escenario.negocioA.otraSucursalId, cantidad: 0, total: 0 });
    expect(primera.porDia).toHaveLength(centro.body.porDia.length);
    expect(centro.body.porCategoria[0]).toMatchObject({ unidades: 1, total: 45 });
    expect(centro.body.anterior).toMatchObject({ cantidad: 0, total: 0 });
  });

  it("exporta un Excel con sus cuatro hojas (CA-08.7)", async () => {
    await vender([{ productoId: tortaId, cantidad: 2 }], [{ metodo: "EFECTIVO", importe: 90 }]);

    const respuesta = await adminA
      .get(`/api/v1/reportes/excel?${periodo()}`)
      .buffer(true)
      .parse((res, listo) => {
        const partes: Buffer[] = [];
        res.on("data", (parte: Buffer) => partes.push(parte));
        res.on("end", () => listo(null, Buffer.concat(partes)));
      });

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers["content-disposition"]).toContain(".xlsx");

    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(respuesta.body);
    expect(libro.worksheets.map((hoja) => hoja.name)).toEqual(["Resumen", "Ventas", "Productos", "Mermas"]);
    expect(libro.getWorksheet("Ventas")!.getRow(2).getCell(6).value).toBe(90);
  });

  it("solo el administrador accede; el periodo debe ser válido (CA-08.8, R1)", async () => {
    const empleado = await ingresar("empleado@a.pe");
    expect((await empleado.get(`/api/v1/reportes/resumen?${periodo()}`)).status).toBe(403);
    expect((await empleado.get(`/api/v1/reportes/excel?${periodo()}`)).status).toBe(403);

    const invertido = await adminA.get(
      `/api/v1/reportes/resumen?desde=${hoy()}&hasta=${sumarDias(hoy(), -5)}`,
    );
    expect(invertido.status).toBe(422);
    expect(invertido.body.error.codigo).toBe("PERIODO_INVALIDO");
  });

  it("otro negocio no ve las ventas (AC04)", async () => {
    await vender([{ productoId: tortaId, cantidad: 1 }], [{ metodo: "EFECTIVO", importe: 45 }]);

    const adminB = await ingresar("admin@b.pe");
    const { body } = await adminB.get(`/api/v1/reportes/resumen?${periodo()}`);

    expect(body.ventas.cantidad).toBe(0);
    expect(body.productos).toEqual([]);
  });
});
