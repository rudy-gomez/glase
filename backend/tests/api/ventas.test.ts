import { randomUUID } from "node:crypto";
import ExcelJS from "exceljs";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { fechaEnLima, sumarDias } from "../../src/shared/dominio/fechas";
import { type Escenario, ingresar, prepararEscenario, prisma } from "./entorno";

type Agente = Awaited<ReturnType<typeof ingresar>>;

let escenario: Escenario;
let tortaId: string;
let cafeId: string;

const hoy = () => fechaEnLima(new Date());

/** Crea un lote directamente en la tienda indicada. */
async function lote(productoId: string, cantidad: number, diasParaVencer: number | null, tiendaId?: string) {
  const lote = await prisma.lote.create({
    data: {
      negocioId: escenario.negocioA.id,
      productoId,
      ubicacionId: tiendaId ?? escenario.negocioA.tiendaId,
      cantidadInicial: cantidad,
      cantidad,
      vencimiento: diasParaVencer === null ? null : new Date(`${sumarDias(hoy(), diasParaVencer)}T00:00:00Z`),
    },
  });
  return lote.id;
}

/** Abre una caja para el agente en la sucursal indicada (por defecto, Centro). */
async function abrirCaja(agente: Agente, sucursalId = escenario.negocioA.sucursalId, nombre = "Caja 1") {
  const adminA = await ingresar("admin@a.pe");
  const caja = await adminA.post("/api/v1/cajas").send({ sucursalId, nombre });
  const sesion = await agente.post("/api/v1/caja/sesiones").send({ cajaId: caja.body.id, fondoInicial: 100 });
  expect(sesion.status).toBe(201);
  return sesion.body.id as string;
}

function vender(
  agente: Agente,
  lineas: { productoId: string; cantidad: number }[],
  pagos: { metodo: string; importe: number }[],
  clave = randomUUID(),
) {
  return agente.post("/api/v1/ventas").set("Idempotency-Key", clave).send({ lineas, pagos });
}

const stock = async (productoId: string) =>
  (await prisma.lote.aggregate({ where: { productoId }, _sum: { cantidad: true } }))._sum.cantidad ?? 0;

beforeEach(async () => {
  escenario = await prepararEscenario();
  const base = {
    negocioId: escenario.negocioA.id,
    ubicacionId: escenario.negocioA.tiendaId,
    categoriaId: escenario.categoriaA,
  };

  tortaId = (
    await prisma.producto.create({
      data: { ...base, nombre: "Torta de chocolate", nombreBusqueda: "torta de chocolate", precio: 45 },
    })
  ).id;
  cafeId = (
    await prisma.producto.create({
      data: { ...base, nombre: "Café", nombreBusqueda: "cafe", precio: 6.5, perecible: false },
    })
  ).id;
});

afterAll(() => prisma.$disconnect());

describe("API · Ventas · productos para vender", () => {
  it("muestra precio y unidades disponibles sin contar vencidas (CA-06.10)", async () => {
    await lote(tortaId, 5, 2);
    await lote(tortaId, 4, -1);
    const adminA = await ingresar("admin@a.pe");
    await abrirCaja(adminA);

    const { body } = await adminA.get("/api/v1/ventas/productos?buscar=torta");

    expect(body.datos).toEqual([
      expect.objectContaining({ id: tortaId, precio: 45, disponible: 5, vencido: 4 }),
    ]);
  });

  it("sin caja abierta no hay productos para vender (CA-06.16)", async () => {
    const adminA = await ingresar("admin@a.pe");
    const respuesta = await adminA.get("/api/v1/ventas/productos");

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.error.codigo).toBe("SESION_NO_ABIERTA");
  });
});

describe("API · Ventas · confirmar", () => {
  it("registra venta, cobro, vuelto y descuento de stock (CA-06.11)", async () => {
    await lote(tortaId, 5, 3);
    const adminA = await ingresar("admin@a.pe");
    const sesionId = await abrirCaja(adminA);

    const respuesta = await vender(
      adminA,
      [{ productoId: tortaId, cantidad: 2 }],
      [{ metodo: "EFECTIVO", importe: 100 }],
    );

    expect(respuesta.status).toBe(201);
    expect(respuesta.body).toMatchObject({
      numero: 1,
      total: 90,
      vuelto: 10,
      estado: "CONFIRMADA",
      cajero: "Admin A",
      caja: "Caja 1",
      lineas: [{ nombre: "Torta de chocolate", cantidad: 2, precioUnitario: 45, subtotal: 90 }],
      pagos: [{ metodo: "EFECTIVO", importe: 100 }],
    });
    expect(await stock(tortaId)).toBe(3);

    const movimientos = await prisma.movimiento.findMany({ where: { tipo: "VENTA" } });
    expect(movimientos).toHaveLength(1);
    expect(movimientos[0]).toMatchObject({ cantidad: -2, operacionId: respuesta.body.id });

    const { body: caja } = await adminA.get(`/api/v1/caja/sesiones/${sesionId}`);
    expect(caja).toMatchObject({ ventas: 1, vuelto: 10, efectivoEsperado: 190 });
  });

  it("descuenta por FEFO y nunca de lotes vencidos (CA-06.12)", async () => {
    const vencido = await lote(tortaId, 4, -1);
    const primero = await lote(tortaId, 2, 1);
    const segundo = await lote(tortaId, 5, 3);
    const adminA = await ingresar("admin@a.pe");
    await abrirCaja(adminA);

    await vender(adminA, [{ productoId: tortaId, cantidad: 3 }], [{ metodo: "TARJETA", importe: 135 }]);

    const saldos = await prisma.lote.findMany({ where: { id: { in: [vencido, primero, segundo] } } });
    const saldo = (id: string) => saldos.find((l) => l.id === id)!.cantidad;
    expect([saldo(vencido), saldo(primero), saldo(segundo)]).toEqual([4, 0, 4]);
  });

  it("si falta stock de una línea, no guarda nada (CA-06.13, R5)", async () => {
    await lote(tortaId, 5, 2);
    await lote(cafeId, 2, null);
    const adminA = await ingresar("admin@a.pe");
    const sesionId = await abrirCaja(adminA);

    const respuesta = await vender(
      adminA,
      [
        { productoId: tortaId, cantidad: 1 },
        { productoId: cafeId, cantidad: 3 },
      ],
      [{ metodo: "EFECTIVO", importe: 100 }],
    );

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error).toMatchObject({ codigo: "STOCK_INSUFICIENTE" });
    expect(respuesta.body.error.mensaje).toContain("Café");

    // Atomicidad: ni venta, ni descuento de la torta, ni movimientos, ni cobro.
    expect(await prisma.venta.count()).toBe(0);
    expect(await stock(tortaId)).toBe(5);
    expect(await prisma.movimiento.count({ where: { tipo: "VENTA" } })).toBe(0);
    expect(await prisma.movimientoCaja.count({ where: { sesionId } })).toBe(0);
  });

  it("rechaza pagos incompletos y excesos que no son efectivo (CA-06.14)", async () => {
    await lote(tortaId, 5, 2);
    const adminA = await ingresar("admin@a.pe");
    await abrirCaja(adminA);

    const incompleto = await vender(
      adminA,
      [{ productoId: tortaId, cantidad: 2 }],
      [{ metodo: "EFECTIVO", importe: 80 }],
    );
    const excedido = await vender(
      adminA,
      [{ productoId: tortaId, cantidad: 2 }],
      [{ metodo: "YAPE", importe: 95 }],
    );

    expect(incompleto.body.error.codigo).toBe("PAGO_INSUFICIENTE");
    expect(excedido.body.error.codigo).toBe("PAGO_EXCEDIDO");
  });

  it("acepta pago mixto con vuelto del efectivo (CA-06.15)", async () => {
    await lote(tortaId, 5, 2);
    const adminA = await ingresar("admin@a.pe");
    await abrirCaja(adminA);

    const respuesta = await vender(
      adminA,
      [{ productoId: tortaId, cantidad: 2 }],
      [
        { metodo: "YAPE", importe: 50 },
        { metodo: "EFECTIVO", importe: 50 },
      ],
    );

    expect(respuesta.status).toBe(201);
    expect(respuesta.body).toMatchObject({ total: 90, vuelto: 10 });
    expect(respuesta.body.metodos.sort()).toEqual(["EFECTIVO", "YAPE"]);
  });

  it("sin caja abierta no se vende (CA-06.16)", async () => {
    await lote(tortaId, 5, 2);
    const adminA = await ingresar("admin@a.pe");

    const respuesta = await vender(
      adminA,
      [{ productoId: tortaId, cantidad: 1 }],
      [{ metodo: "EFECTIVO", importe: 45 }],
    );

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.error.codigo).toBe("SESION_NO_ABIERTA");
  });

  it("toma el precio del catálogo e ignora precios enviados por la interfaz (R2)", async () => {
    await lote(tortaId, 5, 2);
    const adminA = await ingresar("admin@a.pe");
    await abrirCaja(adminA);

    const respuesta = await adminA
      .post("/api/v1/ventas")
      .set("Idempotency-Key", randomUUID())
      .send({
        lineas: [{ productoId: tortaId, cantidad: 1, precioUnitario: 1 }],
        pagos: [{ metodo: "EFECTIVO", importe: 45 }],
      });

    expect(respuesta.body.total).toBe(45);
  });

  it("exige la cabecera Idempotency-Key", async () => {
    const adminA = await ingresar("admin@a.pe");
    const respuesta = await adminA
      .post("/api/v1/ventas")
      .send({ lineas: [{ productoId: tortaId, cantidad: 1 }], pagos: [{ metodo: "EFECTIVO", importe: 45 }] });

    expect(respuesta.status).toBe(400);
  });

  it("rechaza productos repetidos, inactivos y de otro negocio", async () => {
    await lote(tortaId, 5, 2);
    const adminA = await ingresar("admin@a.pe");
    await abrirCaja(adminA);

    const repetido = await vender(
      adminA,
      [
        { productoId: tortaId, cantidad: 1 },
        { productoId: tortaId, cantidad: 1 },
      ],
      [{ metodo: "EFECTIVO", importe: 90 }],
    );
    expect(repetido.body.error.codigo).toBe("PRODUCTO_REPETIDO");

    const deOtro = await prisma.categoria.create({
      data: { negocioId: escenario.negocioB.id, nombre: "Panes" },
    });
    const ajeno = await prisma.producto.create({
      data: {
        negocioId: escenario.negocioB.id,
        ubicacionId: escenario.negocioB.tiendaId,
        categoriaId: deOtro.id,
        nombre: "Pan",
        nombreBusqueda: "pan",
        precio: 1,
      },
    });
    const otroNegocio = await vender(
      adminA,
      [{ productoId: ajeno.id, cantidad: 1 }],
      [{ metodo: "EFECTIVO", importe: 1 }],
    );
    expect(otroNegocio.status).toBe(404);

    await prisma.producto.update({ where: { id: tortaId }, data: { activo: false } });
    const inactivo = await vender(
      adminA,
      [{ productoId: tortaId, cantidad: 1 }],
      [{ metodo: "EFECTIVO", importe: 45 }],
    );
    expect(inactivo.body.error.codigo).toBe("PRODUCTO_INACTIVO");
  });

  it("numera las ventas de forma correlativa por negocio", async () => {
    await lote(cafeId, 10, null);
    const adminA = await ingresar("admin@a.pe");
    await abrirCaja(adminA);

    const numeros = [];
    for (let i = 0; i < 3; i++) {
      const { body } = await vender(
        adminA,
        [{ productoId: cafeId, cantidad: 1 }],
        [{ metodo: "EFECTIVO", importe: 6.5 }],
      );
      numeros.push(body.numero);
    }

    expect(numeros).toEqual([1, 2, 3]);
  });
});

describe("API · Ventas · integridad (EQ-06, AC06)", () => {
  it("el mismo Idempotency-Key repetido registra una sola venta (CA-06.17)", async () => {
    await lote(tortaId, 5, 2);
    const adminA = await ingresar("admin@a.pe");
    const sesionId = await abrirCaja(adminA);
    const clave = randomUUID();
    const pedido = [{ productoId: tortaId, cantidad: 2 }];
    const pagos = [{ metodo: "EFECTIVO", importe: 90 }];

    const primera = await vender(adminA, pedido, pagos, clave);
    const reintento = await vender(adminA, pedido, pagos, clave);

    expect(primera.status).toBe(201);
    expect(reintento.status).toBe(200);
    expect(reintento.body.id).toBe(primera.body.id);
    expect(await prisma.venta.count()).toBe(1);
    expect(await stock(tortaId)).toBe(3);
    expect(await prisma.movimientoCaja.count({ where: { sesionId, tipo: "COBRO" } })).toBe(1);
  });

  it("dos reintentos simultáneos con la misma clave: una venta, un descuento y un cobro", async () => {
    await lote(tortaId, 5, 2);
    const adminA = await ingresar("admin@a.pe");
    await abrirCaja(adminA);
    const clave = randomUUID();
    const pedido = [{ productoId: tortaId, cantidad: 1 }];
    const pagos = [{ metodo: "EFECTIVO", importe: 45 }];

    const respuestas = await Promise.all([
      vender(adminA, pedido, pagos, clave),
      vender(adminA, pedido, pagos, clave),
    ]);

    expect(respuestas.map((r) => r.status).sort()).toEqual([200, 201]);
    expect(new Set(respuestas.map((r) => r.body.id)).size).toBe(1);
    expect(await prisma.venta.count()).toBe(1);
    expect(await stock(tortaId)).toBe(4);
    expect(await prisma.movimientoCaja.count({ where: { tipo: "COBRO" } })).toBe(1);
  });

  it("dos cajeros venden la última unidad de la misma tienda: solo uno lo logra", async () => {
    await lote(tortaId, 1, 2);
    const adminA = await ingresar("admin@a.pe");
    await abrirCaja(adminA);

    const cajero = await ingresar("cajero@a.pe");
    await abrirCaja(cajero, escenario.negocioA.sucursalId, "Caja 2");

    const pedido = [{ productoId: tortaId, cantidad: 1 }];
    const pagos = [{ metodo: "EFECTIVO", importe: 45 }];
    const respuestas = await Promise.all([vender(adminA, pedido, pagos), vender(cajero, pedido, pagos)]);

    expect(respuestas.map((r) => r.status).sort()).toEqual([201, 422]);
    expect(await stock(tortaId)).toBe(0);
    expect(await prisma.venta.count()).toBe(1);
  });

  it("ventas simultáneas en sucursales distintas afectan solo a su tienda", async () => {
    await lote(tortaId, 1, 2);
    await lote(tortaId, 1, 2, escenario.negocioA.otraTiendaId);

    const adminA = await ingresar("admin@a.pe");
    await abrirCaja(adminA);

    await prisma.usuario.update({
      where: { email: "empleado@a.pe" },
      data: {
        permisos: { set: ["caja.operar", "ventas.registrar"] },
        sucursales: { create: [{ sucursalId: escenario.negocioA.otraSucursalId }] },
      },
    });
    const empleado = await ingresar("empleado@a.pe");
    await abrirCaja(empleado, escenario.negocioA.otraSucursalId, "Norte 1");

    const pedido = [{ productoId: tortaId, cantidad: 1 }];
    const pagos = [{ metodo: "EFECTIVO", importe: 45 }];
    const respuestas = await Promise.all([vender(adminA, pedido, pagos), vender(empleado, pedido, pagos)]);

    expect(respuestas.map((r) => r.status)).toEqual([201, 201]);
    expect(await stock(tortaId)).toBe(0);
  });
});

describe("API · Ventas · anular (HU10)", () => {
  async function ventaPagada(agente: Agente, metodo = "EFECTIVO", importe = 100) {
    const { body } = await vender(agente, [{ productoId: tortaId, cantidad: 2 }], [{ metodo, importe }]);
    return body.id as string;
  }

  it("anula con reingreso: devuelve stock a sus lotes y el cobro en efectivo (CA-10.1)", async () => {
    const loteId = await lote(tortaId, 5, 2);
    const adminA = await ingresar("admin@a.pe");
    const sesionId = await abrirCaja(adminA);
    const ventaId = await ventaPagada(adminA);

    const respuesta = await adminA
      .post(`/api/v1/ventas/${ventaId}/anulacion`)
      .send({ motivo: "Cliente desistió", destino: "REINGRESO" });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toMatchObject({
      estado: "ANULADA",
      anulacion: { por: "Admin A", motivo: "Cliente desistió", destino: "REINGRESO" },
    });
    expect((await prisma.lote.findUniqueOrThrow({ where: { id: loteId } })).cantidad).toBe(5);
    expect(await prisma.movimiento.count({ where: { tipo: "ANULACION_VENTA", cantidad: 2 } })).toBe(1);

    // Pagó 100 con vuelto 10: se devuelven 90 en efectivo.
    const { body: caja } = await adminA.get(`/api/v1/caja/sesiones/${sesionId}`);
    expect(caja.porMetodo).toEqual([{ metodo: "EFECTIVO", cobros: 100, devoluciones: 90 }]);
    expect(caja.efectivoEsperado).toBe(100);
  });

  it("anula con merma: devuelve el cobro y el stock no aumenta (CA-10.2)", async () => {
    await lote(tortaId, 5, 2);
    const adminA = await ingresar("admin@a.pe");
    const sesionId = await abrirCaja(adminA);
    const ventaId = await ventaPagada(adminA, "YAPE", 90);

    const respuesta = await adminA
      .post(`/api/v1/ventas/${ventaId}/anulacion`)
      .send({ motivo: "Torta dañada", destino: "MERMA" });

    expect(respuesta.body.anulacion.destino).toBe("MERMA");
    expect(await stock(tortaId)).toBe(3);

    const { body: caja } = await adminA.get(`/api/v1/caja/sesiones/${sesionId}`);
    expect(caja.porMetodo).toEqual([{ metodo: "YAPE", cobros: 90, devoluciones: 90 }]);
    expect(caja.efectivoEsperado).toBe(100);
  });

  it("no anula dos veces (CA-10.3)", async () => {
    await lote(tortaId, 5, 2);
    const adminA = await ingresar("admin@a.pe");
    await abrirCaja(adminA);
    const ventaId = await ventaPagada(adminA);

    await adminA.post(`/api/v1/ventas/${ventaId}/anulacion`).send({ motivo: "Error", destino: "REINGRESO" });
    const segunda = await adminA
      .post(`/api/v1/ventas/${ventaId}/anulacion`)
      .send({ motivo: "Otra vez", destino: "REINGRESO" });

    expect(segunda.status).toBe(409);
    expect(segunda.body.error.codigo).toBe("VENTA_YA_ANULADA");
    expect(await stock(tortaId)).toBe(5);
  });

  it("el cajero sin ventas.anular no anula (CA-10.4)", async () => {
    await lote(tortaId, 5, 2);
    const adminA = await ingresar("admin@a.pe");
    await abrirCaja(adminA);
    const ventaId = await ventaPagada(adminA);

    const cajero = await ingresar("cajero@a.pe");
    const respuesta = await cajero
      .post(`/api/v1/ventas/${ventaId}/anulacion`)
      .send({ motivo: "Prueba", destino: "REINGRESO" });

    expect(respuesta.status).toBe(403);
  });

  it("exige motivo y caja abierta para anular", async () => {
    await lote(tortaId, 5, 2);
    const adminA = await ingresar("admin@a.pe");
    const sesionId = await abrirCaja(adminA);
    const ventaId = await ventaPagada(adminA);

    const sinMotivo = await adminA
      .post(`/api/v1/ventas/${ventaId}/anulacion`)
      .send({ motivo: "x", destino: "MERMA" });
    expect(sinMotivo.status).toBe(400);

    await adminA.post(`/api/v1/caja/sesiones/${sesionId}/cierre`).send({ efectivoContado: 190 });
    const sinCaja = await adminA
      .post(`/api/v1/ventas/${ventaId}/anulacion`)
      .send({ motivo: "Cliente desistió", destino: "MERMA" });
    expect(sinCaja.body.error.codigo).toBe("SESION_NO_ABIERTA");
  });
});

describe("API · Ventas · consultas y aislamiento", () => {
  it("lista y filtra ventas; muestra el detalle (CA-06.18, CA-06.19)", async () => {
    await lote(tortaId, 5, 2);
    const adminA = await ingresar("admin@a.pe");
    await abrirCaja(adminA);
    const { body: venta } = await vender(
      adminA,
      [{ productoId: tortaId, cantidad: 1 }],
      [{ metodo: "PLIN", importe: 45 }],
    );
    await vender(adminA, [{ productoId: tortaId, cantidad: 1 }], [{ metodo: "EFECTIVO", importe: 50 }]);
    await adminA
      .post(`/api/v1/ventas/${venta.id}/anulacion`)
      .send({ motivo: "Error de cobro", destino: "REINGRESO" });

    const todas = await adminA.get(`/api/v1/ventas?desde=${hoy()}&hasta=${hoy()}`);
    expect(todas.body.total).toBe(2);
    expect(todas.body.datos[0].numero).toBe(2);

    const conPlin = await adminA.get("/api/v1/ventas?metodo=PLIN");
    expect(conPlin.body.datos.map((v: { id: string }) => v.id)).toEqual([venta.id]);

    const porNumero = await adminA.get("/api/v1/ventas?buscar=2");
    expect(porNumero.body.datos.map((v: { numero: number }) => v.numero)).toEqual([2]);
    expect(porNumero.body.datos[0].caja).toEqual(expect.any(String));

    const cajeros = await adminA.get("/api/v1/ventas/cajeros");
    expect(cajeros.body.datos).toHaveLength(1);
    const porCajero = await adminA.get(`/api/v1/ventas?usuarioId=${cajeros.body.datos[0].id}`);
    expect(porCajero.body.total).toBe(2);
    const porNombre = await adminA.get(
      `/api/v1/ventas?buscar=${encodeURIComponent(cajeros.body.datos[0].nombre.slice(0, 3))}`,
    );
    expect(porNombre.body.total).toBe(2);

    const excel = await adminA
      .get(`/api/v1/ventas/excel?metodo=PLIN&desde=${hoy()}&hasta=${hoy()}`)
      .buffer(true)
      .parse((res, listo) => {
        const partes: Buffer[] = [];
        res.on("data", (parte: Buffer) => partes.push(parte));
        res.on("end", () => listo(null, Buffer.concat(partes)));
      });
    expect(excel.status).toBe(200);
    expect(excel.headers["content-disposition"]).toContain(".xlsx");
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(excel.body);
    expect(libro.worksheets.map((hoja) => hoja.name)).toEqual([
      "Ventas",
      "Productos",
      "Métodos de pago",
      "Personal",
    ]);
    const hojaVentas = libro.getWorksheet("Ventas")!;
    const valores: unknown[] = [];
    hojaVentas.eachRow((fila) => valores.push(...(fila.values as unknown[])));
    expect(valores).toContain("Plin");
    expect(valores).toContain("Anulada");

    const anuladas = await adminA.get("/api/v1/ventas?estado=ANULADA");
    expect(anuladas.body.datos.map((v: { id: string }) => v.id)).toEqual([venta.id]);

    const detalle = await adminA.get(`/api/v1/ventas/${venta.id}`);
    expect(detalle.body).toMatchObject({
      numero: 1,
      pagos: [{ metodo: "PLIN", importe: 45 }],
      estado: "ANULADA",
    });
  });

  it("otro negocio no ve ni anula la venta (AC04)", async () => {
    await lote(tortaId, 5, 2);
    const adminA = await ingresar("admin@a.pe");
    await abrirCaja(adminA);
    const { body: venta } = await vender(
      adminA,
      [{ productoId: tortaId, cantidad: 1 }],
      [{ metodo: "EFECTIVO", importe: 45 }],
    );

    const adminB = await ingresar("admin@b.pe");
    expect((await adminB.get(`/api/v1/ventas/${venta.id}`)).status).toBe(404);
    expect((await adminB.get("/api/v1/ventas")).body.total).toBe(0);
    expect(
      (await adminB.post(`/api/v1/ventas/${venta.id}/anulacion`).send({ motivo: "Ajeno", destino: "MERMA" }))
        .status,
    ).toBe(404);
  });

  it("el empleado no ve ventas de sucursales que no tiene asignadas", async () => {
    await lote(tortaId, 1, 2, escenario.negocioA.otraTiendaId);
    const adminA = await ingresar("admin@a.pe");
    await abrirCaja(adminA, escenario.negocioA.otraSucursalId, "Norte 1");
    const { body: venta } = await vender(
      adminA,
      [{ productoId: tortaId, cantidad: 1 }],
      [{ metodo: "EFECTIVO", importe: 45 }],
    );

    const cajero = await ingresar("cajero@a.pe");
    expect((await cajero.get(`/api/v1/ventas/${venta.id}`)).status).toBe(404);
    expect((await cajero.get("/api/v1/ventas")).body.total).toBe(0);
  });
});
