import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { fechaEnLima, sumarDias } from "../../src/shared/dominio/fechas";
import { app, type Escenario, ingresar, prepararEscenario, prisma } from "./entorno";

type Agente = Awaited<ReturnType<typeof ingresar>>;

let escenario: Escenario;
let tortaId: string;
let galletaId: string;

const hoy = () => fechaEnLima(new Date());

async function lote(productoId: string, cantidad: number, diasParaVencer: number | null, tiendaId?: string) {
  await prisma.lote.create({
    data: {
      negocioId: escenario.negocioA.id,
      productoId,
      ubicacionId: tiendaId ?? escenario.negocioA.tiendaId,
      cantidadInicial: cantidad,
      cantidad,
      vencimiento: diasParaVencer === null ? null : new Date(`${sumarDias(hoy(), diasParaVencer)}T00:00:00Z`),
    },
  });
}

const habilitar = (negocioId: string) =>
  prisma.negocio.update({ where: { id: negocioId }, data: { tiendaHabilitada: true } });

/** Tienda A publicada en «dulce-a» con una mesa en Centro (código MESA0001). */
async function tiendaPublicada() {
  await habilitar(escenario.negocioA.id);
  const adminA = await ingresar("admin@a.pe");
  const tienda = await adminA.put("/api/v1/tienda").send({
    slug: "dulce-a",
    colorMarca: "#1b4636",
    descripcion: "Postres de prueba",
    publicada: true,
  });
  expect(tienda.status).toBe(200);
  const mesa = await prisma.mesa.create({
    data: {
      negocioId: escenario.negocioA.id,
      sucursalId: escenario.negocioA.sucursalId,
      nombre: "Mesa 1",
      codigo: "MESA0001",
    },
  });
  return { adminA, mesaId: mesa.id };
}

/** Cliente que escanea el QR: el agente guarda la cookie del pase. */
async function escanear(codigo = "MESA0001") {
  const cliente = request.agent(app);
  const respuesta = await cliente.get(`/api/v1/publico/q/${codigo}`);
  return { cliente, respuesta };
}

async function abrirCaja(agente: Agente, sucursalId = escenario.negocioA.sucursalId) {
  const adminA = await ingresar("admin@a.pe");
  const caja = await adminA.post("/api/v1/cajas").send({ sucursalId, nombre: "Caja 1" });
  const sesion = await agente.post("/api/v1/caja/sesiones").send({ cajaId: caja.body.id, fondoInicial: 100 });
  expect(sesion.status).toBe(201);
}

const stock = async (productoId: string) =>
  (await prisma.lote.aggregate({ where: { productoId }, _sum: { cantidad: true } }))._sum.cantidad ?? 0;

beforeEach(async () => {
  escenario = await prepararEscenario();
  const base = { negocioId: escenario.negocioA.id, categoriaId: escenario.categoriaA };
  tortaId = (
    await prisma.producto.create({
      data: { ...base, nombre: "Torta de chocolate", nombreBusqueda: "torta de chocolate", precio: 45 },
    })
  ).id;
  galletaId = (
    await prisma.producto.create({
      data: { ...base, nombre: "Galleta", nombreBusqueda: "galleta", precio: 2.5, perecible: false },
    })
  ).id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("API · Tienda · módulo y configuración", () => {
  it("sin el módulo habilitado no hay tienda (MODULO_NO_HABILITADO)", async () => {
    const adminA = await ingresar("admin@a.pe");

    expect((await adminA.get("/api/v1/tienda/estado")).body).toEqual({ habilitada: false });
    const respuesta = await adminA.get("/api/v1/tienda");
    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.codigo).toBe("MODULO_NO_HABILITADO");
  });

  it("el superadministrador habilita el módulo y el plan lo trae incluido", async () => {
    const superadmin = await ingresar("super@test.pe");
    const cambio = await superadmin
      .patch(`/api/v1/plataforma/negocios/${escenario.negocioA.id}`)
      .send({ tiendaHabilitada: true });
    expect(cambio.status).toBe(200);

    const adminA = await ingresar("admin@a.pe");
    expect((await adminA.get("/api/v1/tienda/estado")).body).toEqual({ habilitada: true });
    // Borrador con un enlace sugerido a partir del nombre del negocio.
    expect((await adminA.get("/api/v1/tienda")).body).toMatchObject({
      publicada: false,
      slug: expect.any(String),
    });

    const plan = await superadmin.post("/api/v1/plataforma/planes").send({
      nombre: "Pro",
      precioMensual: 150,
      limiteSucursales: 3,
      limiteUsuarios: 10,
      incluyeTienda: true,
    });
    await superadmin
      .patch(`/api/v1/plataforma/negocios/${escenario.negocioB.id}`)
      .send({ planId: plan.body.id });
    const adminB = await ingresar("admin@b.pe");
    expect((await adminB.get("/api/v1/tienda/estado")).body).toEqual({ habilitada: true });
  });

  it("el enlace es único entre negocios y no usa palabras reservadas", async () => {
    await tiendaPublicada();
    await habilitar(escenario.negocioB.id);
    const adminB = await ingresar("admin@b.pe");
    const datos = { colorMarca: "#1b4636", publicada: true };

    const tomado = await adminB.put("/api/v1/tienda").send({ ...datos, slug: "dulce-a" });
    expect(tomado.status).toBe(409);
    expect(tomado.body.error.codigo).toBe("ENLACE_EN_USO");

    const reservado = await adminB.put("/api/v1/tienda").send({ ...datos, slug: "ingresar" });
    expect(reservado.status).toBe(422);
    expect(reservado.body.error.codigo).toBe("ENLACE_INVALIDO");
  });

  it("cada tienda personaliza su sitio y se conserva al guardar sin cambiarlo", async () => {
    const { adminA } = await tiendaPublicada();
    const sitio = {
      estilo: "artesanal",
      portada: "vitrina",
      titular: "Tortas de casa, como las de la abuela",
      estrellaId: tortaId,
      destacados: [tortaId, tortaId],
      secciones: { favoritos: true, carta: true, ver3d: false, galeria: true, comoPedir: false, visitanos: true },
    };

    const guardada = await adminA
      .put("/api/v1/tienda")
      .send({ slug: "dulce-a", colorMarca: "#a0522d", publicada: true, sitio });
    expect(guardada.status).toBe(200);
    expect(guardada.body.sitio).toEqual({ ...sitio, destacados: [tortaId] });

    // Guardar solo los datos (sin «sitio») no borra la personalización.
    await adminA.put("/api/v1/tienda").send({ slug: "dulce-a", colorMarca: "#a0522d", publicada: true });
    const { body } = await request(app).get("/api/v1/publico/tiendas/dulce-a");
    expect(body.tienda.sitio).toMatchObject({ estilo: "artesanal", portada: "vitrina", estrellaId: tortaId });

    const invalido = await adminA
      .put("/api/v1/tienda")
      .send({ slug: "dulce-a", colorMarca: "#a0522d", publicada: true, sitio: { ...sitio, estilo: "neon" } });
    expect(invalido.status).toBe(400);

    const otraPortada = await adminA
      .put("/api/v1/tienda")
      .send({ slug: "dulce-a", colorMarca: "#a0522d", publicada: true, sitio: { ...sitio, portada: "carrusel" } });
    expect(otraPortada.status).toBe(400);
  });

  it("solo el administrador configura la tienda", async () => {
    await habilitar(escenario.negocioA.id);
    const cajero = await ingresar("cajero@a.pe");
    expect(
      (await cajero.put("/api/v1/tienda").send({ slug: "x-y-z", colorMarca: "#000000", publicada: true }))
        .status,
    ).toBe(403);
  });
});

describe("API · Tienda · carta pública", () => {
  it("muestra solo productos activos del negocio de la tienda (aislamiento entre negocios)", async () => {
    await tiendaPublicada();
    await prisma.producto.update({ where: { id: galletaId }, data: { activo: false } });
    const categoriaB = await prisma.categoria.create({
      data: { negocioId: escenario.negocioB.id, nombre: "Panes" },
    });
    const panB = await prisma.producto.create({
      data: {
        negocioId: escenario.negocioB.id,
        categoriaId: categoriaB.id,
        nombre: "Pan B",
        nombreBusqueda: "pan b",
        precio: 1,
      },
    });

    const { body } = await request(app).get("/api/v1/publico/tiendas/dulce-a");

    expect(body.tienda).toMatchObject({ slug: "dulce-a", descripcion: "Postres de prueba" });
    expect(body.productos.map((p: { id: string }) => p.id)).toEqual([tortaId]);
    // Un producto de B no se sirve desde la tienda de A.
    expect((await request(app).get(`/api/v1/publico/tiendas/dulce-a/productos/${panB.id}/foto`)).status).toBe(
      404,
    );
  });

  it("la carta muestra la galería del producto y sirve sus fotos", async () => {
    const { adminA } = await tiendaPublicada();
    const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
    const { body: producto } = await adminA.post(`/api/v1/productos/${tortaId}/fotos`).attach("foto", PNG, "t.png");
    const [referencia] = producto.galeria;

    const { body } = await request(app).get("/api/v1/publico/tiendas/dulce-a");
    const torta = body.productos.find((p: { id: string }) => p.id === tortaId);
    expect(torta.galeria).toEqual([referencia]);

    const foto = await request(app).get(`/api/v1/publico/tiendas/dulce-a/productos/${tortaId}/fotos/${referencia}`);
    expect(foto.status).toBe(200);
    expect(foto.headers["cache-control"]).toContain("immutable");
    expect(
      (await request(app).get(`/api/v1/publico/tiendas/dulce-a/productos/${tortaId}/fotos/1700000000000`)).status,
    ).toBe(404);
  });

  it("una tienda sin publicar o de un negocio suspendido no se muestra", async () => {
    const { adminA } = await tiendaPublicada();
    await adminA.put("/api/v1/tienda").send({ slug: "dulce-a", colorMarca: "#1b4636", publicada: false });
    expect((await request(app).get("/api/v1/publico/tiendas/dulce-a")).status).toBe(404);

    await adminA.put("/api/v1/tienda").send({ slug: "dulce-a", colorMarca: "#1b4636", publicada: true });
    await prisma.negocio.update({ where: { id: escenario.negocioA.id }, data: { estado: "SUSPENDIDO" } });
    expect((await request(app).get("/api/v1/publico/tiendas/dulce-a")).status).toBe(404);
  });
});

describe("API · Tienda · QR de la mesa y pase de 15 minutos", () => {
  it("escanear el QR da un pase y lleva a la carta", async () => {
    await tiendaPublicada();
    const { cliente, respuesta } = await escanear();

    expect(respuesta.status).toBe(302);
    expect(respuesta.headers.location).toBe("/dulce-a/carta/");
    expect(respuesta.headers["set-cookie"]?.[0]).toMatch(/glase_mesa=.+HttpOnly/);

    const { body } = await cliente.get("/api/v1/publico/mesa");
    expect(body.pase).toMatchObject({ slug: "dulce-a", mesa: { nombre: "Mesa 1", sucursal: "Centro" } });
  });

  it("volver a la carta sin escanear (historial) no da permiso para pedir", async () => {
    await tiendaPublicada();
    expect((await request(app).get("/api/v1/publico/mesa")).body).toEqual({ pase: null });

    const pedido = await request(app)
      .post("/api/v1/publico/pedidos")
      .send({ lineas: [{ productoId: tortaId, cantidad: 1 }] });
    expect(pedido.status).toBe(403);
    expect(pedido.body.error.codigo).toBe("PASE_VENCIDO");
  });

  it("pasados los 15 minutos el pase ya no sirve", async () => {
    await tiendaPublicada();
    await lote(tortaId, 5, 2);
    await abrirCaja(await ingresar("admin@a.pe"));
    const { cliente } = await escanear();
    await prisma.paseMesa.updateMany({ data: { expiraEn: new Date(Date.now() - 1000) } });

    const pedido = await cliente
      .post("/api/v1/publico/pedidos")
      .send({ lineas: [{ productoId: tortaId, cantidad: 1 }] });
    expect(pedido.status).toBe(403);
  });

  it("un QR desconocido, regenerado o de una mesa inactiva no da pase", async () => {
    const { adminA, mesaId } = await tiendaPublicada();

    const desconocido = await escanear("NOEXISTE1");
    expect(desconocido.respuesta.headers.location).toBe("/");
    expect(desconocido.respuesta.headers["set-cookie"]).toBeUndefined();

    await adminA.post(`/api/v1/mesas/${mesaId}/codigo`);
    expect((await escanear("MESA0001")).respuesta.headers["set-cookie"]).toBeUndefined();

    const mesa = await prisma.mesa.findUniqueOrThrow({ where: { id: mesaId } });
    await adminA.patch(`/api/v1/mesas/${mesaId}`).send({ activa: false });
    const inactiva = await escanear(mesa.codigo);
    expect(inactiva.respuesta.headers.location).toBe("/dulce-a/carta/?mesa=inactiva");
    expect(inactiva.respuesta.headers["set-cookie"]).toBeUndefined();
  });
});

describe("API · Tienda · pedidos desde la mesa", () => {
  it("sin caja abierta en la sucursal no se reciben pedidos", async () => {
    await tiendaPublicada();
    await lote(tortaId, 5, 2);
    const { cliente } = await escanear();

    const pedido = await cliente
      .post("/api/v1/publico/pedidos")
      .send({ lineas: [{ productoId: tortaId, cantidad: 1 }] });
    expect(pedido.status).toBe(422);
    expect(pedido.body.error.codigo).toBe("ATENCION_CERRADA");
  });

  it("registra el pedido sin tocar el stock ni la caja", async () => {
    await tiendaPublicada();
    await lote(tortaId, 5, 2);
    await abrirCaja(await ingresar("admin@a.pe"));
    const { cliente } = await escanear();

    const pedido = await cliente.post("/api/v1/publico/pedidos").send({
      lineas: [
        { productoId: tortaId, cantidad: 1 },
        { productoId: tortaId, cantidad: 1 },
      ],
      nota: "Sin velas",
    });

    expect(pedido.status).toBe(201);
    expect(pedido.body).toMatchObject({
      estado: "PENDIENTE",
      total: 90,
      nota: "Sin velas",
      mesa: { nombre: "Mesa 1" },
      lineas: [{ productoId: tortaId, cantidad: 2, precio: 45 }],
    });
    expect(await stock(tortaId)).toBe(5);
    expect(await prisma.venta.count()).toBe(0);
  });

  it("no acepta más de lo disponible ni cuenta lo vencido", async () => {
    await tiendaPublicada();
    await lote(tortaId, 2, 2);
    await lote(tortaId, 10, -1);
    await abrirCaja(await ingresar("admin@a.pe"));
    const { cliente } = await escanear();

    expect((await cliente.get("/api/v1/publico/mesa")).body.pase.disponibles).toEqual({ [tortaId]: 2 });
    const pedido = await cliente
      .post("/api/v1/publico/pedidos")
      .send({ lineas: [{ productoId: tortaId, cantidad: 3 }] });
    expect(pedido.status).toBe(422);
    expect(pedido.body.error.codigo).toBe("PRODUCTO_NO_DISPONIBLE");
  });

  it("un celular tiene un pedido pendiente a la vez y la mesa un máximo de tres", async () => {
    await tiendaPublicada();
    await lote(galletaId, 50, null);
    await abrirCaja(await ingresar("admin@a.pe"));
    const linea = { lineas: [{ productoId: galletaId, cantidad: 1 }] };

    const { cliente } = await escanear();
    expect((await cliente.post("/api/v1/publico/pedidos").send(linea)).status).toBe(201);
    const repetido = await cliente.post("/api/v1/publico/pedidos").send(linea);
    expect(repetido.status).toBe(409);
    expect(repetido.body.error.codigo).toBe("PEDIDO_EN_CURSO");

    for (let i = 0; i < 2; i++) {
      expect((await (await escanear()).cliente.post("/api/v1/publico/pedidos").send(linea)).status).toBe(201);
    }
    const cuarto = await (await escanear()).cliente.post("/api/v1/publico/pedidos").send(linea);
    expect(cuarto.body.error.codigo).toBe("MESA_CON_PEDIDOS");
  });
});

describe("API · Tienda · pedidos en el local", () => {
  async function conPedido() {
    const datos = await tiendaPublicada();
    await lote(tortaId, 5, 2);
    await abrirCaja(await ingresar("admin@a.pe"));
    const { cliente } = await escanear();
    const pedido = await cliente
      .post("/api/v1/publico/pedidos")
      .send({ lineas: [{ productoId: tortaId, cantidad: 1 }] });
    return { ...datos, cliente, pedidoId: pedido.body.id as string };
  }

  it("caja ve los pendientes de su negocio y otro negocio no (AC04)", async () => {
    const { adminA, pedidoId } = await conPedido();

    expect(
      (await adminA.get("/api/v1/pedidos/pendientes")).body.datos.map((p: { id: string }) => p.id),
    ).toEqual([pedidoId]);
    const adminB = await ingresar("admin@b.pe");
    expect((await adminB.get("/api/v1/pedidos/pendientes")).body.datos).toEqual([]);
    expect((await adminB.post(`/api/v1/pedidos/${pedidoId}/aceptar`)).status).toBe(404);
  });

  it("solo quien registra ventas acepta pedidos, y un empleado solo los de su sucursal", async () => {
    const { pedidoId } = await conPedido();
    const sinPermiso = await ingresar("empleado@a.pe");
    expect((await sinPermiso.get("/api/v1/pedidos/pendientes")).status).toBe(403);

    await prisma.pedido.update({
      where: { id: pedidoId },
      data: { sucursalId: escenario.negocioA.otraSucursalId },
    });
    const cajero = await ingresar("cajero@a.pe");
    expect((await cajero.get("/api/v1/pedidos/pendientes")).body.datos).toEqual([]);
    expect((await cajero.post(`/api/v1/pedidos/${pedidoId}/aceptar`)).status).toBe(404);
  });

  it("aceptar y marcar listo avanzan una sola vez, y el cliente ve el estado", async () => {
    const { adminA, cliente, pedidoId } = await conPedido();

    const aceptado = await adminA.post(`/api/v1/pedidos/${pedidoId}/aceptar`);
    expect(aceptado.status).toBe(200);
    expect(aceptado.body).toMatchObject({
      estado: "EN_PREPARACION",
      lineas: [{ productoId: tortaId, cantidad: 1 }],
    });
    expect((await adminA.post(`/api/v1/pedidos/${pedidoId}/aceptar`)).body.error.codigo).toBe(
      "PEDIDO_CERRADO",
    );
    expect((await adminA.get("/api/v1/pedidos/pendientes")).body.datos).toEqual([]);
    expect((await cliente.get("/api/v1/publico/mesa")).body.pase.pedido.estado).toBe("EN_PREPARACION");

    expect((await adminA.post(`/api/v1/pedidos/${pedidoId}/listo`)).body.estado).toBe("LISTO");
    expect((await adminA.post(`/api/v1/pedidos/${pedidoId}/listo`)).status).toBe(409);
    expect(
      (await adminA.get("/api/v1/pedidos/activos")).body.datos.map((p: { estado: string }) => p.estado),
    ).toEqual(["LISTO"]);
    // Aceptado ya no vence: sigue en la cuenta aunque pase su hora.
    await prisma.pedido.update({ where: { id: pedidoId }, data: { venceEn: new Date(Date.now() - 1000) } });
    expect((await adminA.get("/api/v1/pedidos/activos")).body.datos).toHaveLength(1);
  });

  it("un pendiente vencido ya no se puede aceptar", async () => {
    const { adminA, pedidoId } = await conPedido();
    await prisma.pedido.update({ where: { id: pedidoId }, data: { venceEn: new Date(Date.now() - 1000) } });
    expect((await adminA.post(`/api/v1/pedidos/${pedidoId}/aceptar`)).body.error.codigo).toBe(
      "PEDIDO_CERRADO",
    );
    expect((await adminA.get("/api/v1/pedidos/activos")).body.datos).toEqual([]);
  });

  it("un pedido descartado o vencido no deja rastro y el cliente puede pedir de nuevo", async () => {
    const { adminA, cliente, pedidoId } = await conPedido();

    expect((await adminA.post(`/api/v1/pedidos/${pedidoId}/descartar`)).body.estado).toBe("DESCARTADO");
    const otro = await cliente
      .post("/api/v1/publico/pedidos")
      .send({ lineas: [{ productoId: tortaId, cantidad: 1 }] });
    expect(otro.status).toBe(201);

    await prisma.pedido.update({
      where: { id: otro.body.id },
      data: { venceEn: new Date(Date.now() - 1000) },
    });
    expect((await adminA.get("/api/v1/pedidos/pendientes")).body.datos).toEqual([]);
    expect((await cliente.get("/api/v1/publico/mesa")).body.pase.pedido.estado).toBe("VENCIDO");
    expect(await stock(tortaId)).toBe(5);
  });
});

describe("API · Tienda · cobrar la cuenta de la mesa", () => {
  const efectivo = (importe: number) => ({ pagos: [{ metodo: "EFECTIVO", importe }] });
  const cobrar = (agente: Agente, mesaId: string, cuerpo: object) =>
    agente.post(`/api/v1/mesas/${mesaId}/cobro`).set("Idempotency-Key", crypto.randomUUID()).send(cuerpo);

  /** Dos celulares de la misma mesa piden y la cocina acepta ambos pedidos. */
  async function mesaConCuenta() {
    const datos = await tiendaPublicada();
    await lote(tortaId, 5, 2);
    await lote(galletaId, 10, null);
    await abrirCaja(datos.adminA);
    const ids: string[] = [];
    for (const lineas of [
      [{ productoId: tortaId, cantidad: 1 }],
      [
        { productoId: tortaId, cantidad: 1 },
        { productoId: galletaId, cantidad: 2 },
      ],
    ]) {
      const { cliente } = await escanear();
      const pedido = await cliente.post("/api/v1/publico/pedidos").send({ lineas });
      expect((await datos.adminA.post(`/api/v1/pedidos/${pedido.body.id}/aceptar`)).status).toBe(200);
      ids.push(pedido.body.id);
    }
    return { ...datos, ids };
  }

  it("cobra todos los pedidos aceptados con una sola venta", async () => {
    const { adminA, mesaId, ids } = await mesaConCuenta();

    const cobro = await cobrar(adminA, mesaId, efectivo(100));
    expect(cobro.status).toBe(201);
    expect(cobro.body).toMatchObject({ mesa: { nombre: "Mesa 1" }, venta: { total: 95, vuelto: 5 } });
    expect(cobro.body.pedidos).toEqual(ids);

    expect(await prisma.venta.count()).toBe(1);
    expect(await stock(tortaId)).toBe(3);
    expect(await stock(galletaId)).toBe(8);
    const pedidos = await prisma.pedido.findMany({ where: { id: { in: ids } } });
    expect(pedidos.every((p) => p.estado === "COBRADO" && p.ventaId === cobro.body.venta.id)).toBe(true);
    expect((await adminA.get("/api/v1/pedidos/activos")).body.datos).toEqual([]);

    const otraVez = await cobrar(adminA, mesaId, efectivo(10));
    expect(otraVez.body.error.codigo).toBe("MESA_SIN_CUENTA");
  });

  it("los pendientes no se cobran y una venta fallida devuelve los pedidos a la cuenta", async () => {
    const { adminA, mesaId, ids } = await mesaConCuenta();
    const { cliente } = await escanear();
    const pendiente = await cliente
      .post("/api/v1/publico/pedidos")
      .send({ lineas: [{ productoId: galletaId, cantidad: 1 }] });

    // Alguien vendió la última torta en el mostrador antes de cobrar la mesa.
    await prisma.lote.updateMany({ where: { productoId: tortaId }, data: { cantidad: 0 } });
    const fallido = await cobrar(adminA, mesaId, efectivo(100));
    expect(fallido.body.error.codigo).toBe("STOCK_INSUFICIENTE");
    expect(await prisma.venta.count()).toBe(0);
    const estados = await prisma.pedido.findMany({ where: { id: { in: ids } }, select: { estado: true } });
    expect(estados.map((p) => p.estado)).toEqual(["EN_PREPARACION", "EN_PREPARACION"]);
    expect((await prisma.pedido.findUnique({ where: { id: pendiente.body.id } }))?.estado).toBe("PENDIENTE");
  });

  it("solo cobra quien tiene su caja abierta en la sucursal de la mesa", async () => {
    const { adminA, mesaId } = await mesaConCuenta();

    const cajero = await ingresar("cajero@a.pe");
    expect((await cobrar(cajero, mesaId, efectivo(100))).body.error.codigo).toBe("SESION_NO_ABIERTA");
    const adminB = await ingresar("admin@b.pe");
    expect((await cobrar(adminB, mesaId, efectivo(100))).status).toBe(404);
    const sinPermiso = await ingresar("empleado@a.pe");
    expect((await cobrar(sinPermiso, mesaId, efectivo(100))).status).toBe(403);

    // La caja del administrador es de Centro: no cobra una mesa de la otra sucursal.
    const otraMesa = await prisma.mesa.create({
      data: {
        negocioId: escenario.negocioA.id,
        sucursalId: escenario.negocioA.otraSucursalId,
        nombre: "Terraza",
        codigo: "MESA0002",
      },
    });
    await prisma.pedido.create({
      data: {
        negocioId: escenario.negocioA.id,
        sucursalId: escenario.negocioA.otraSucursalId,
        mesaId: otraMesa.id,
        estado: "EN_PREPARACION",
        total: 2.5,
        venceEn: new Date(),
        lineas: { create: [{ productoId: galletaId, nombre: "Galleta", precio: 2.5, cantidad: 1 }] },
      },
    });
    expect((await cobrar(adminA, otraMesa.id, efectivo(10))).body.error.codigo).toBe("CAJA_DE_OTRA_SUCURSAL");
  });
});

describe("API · Tienda · mesas", () => {
  it("crea mesas solo en sucursales del negocio y sin nombres repetidos", async () => {
    await habilitar(escenario.negocioA.id);
    const adminA = await ingresar("admin@a.pe");

    const mesa = await adminA
      .post("/api/v1/mesas")
      .send({ sucursalId: escenario.negocioA.sucursalId, nombre: "Mesa 1" });
    expect(mesa.status).toBe(201);
    expect(mesa.body.codigo).toMatch(/^[2-9A-Z]{10}$/);

    const repetida = await adminA
      .post("/api/v1/mesas")
      .send({ sucursalId: escenario.negocioA.sucursalId, nombre: "mesa 1" });
    expect(repetida.status).toBe(409);

    const ajena = await adminA
      .post("/api/v1/mesas")
      .send({ sucursalId: escenario.negocioB.sucursalId, nombre: "Mesa 9" });
    expect(ajena.status).toBe(404);

    const adminB = await ingresar("admin@b.pe");
    expect((await adminB.patch(`/api/v1/mesas/${mesa.body.id}`).send({ activa: false })).status).toBe(403);
  });
});

describe("API · Catálogo · modelo 3D en la carta", () => {
  it("sube el .glb, lo sirve en la carta pública y se puede quitar", async () => {
    const { adminA } = await tiendaPublicada();
    const modelo = Buffer.alloc(24);
    modelo.write("glTF", 0, "ascii");
    modelo.writeUInt32LE(2, 4);
    modelo.writeUInt32LE(24, 8);

    const subido = await adminA
      .put(`/api/v1/productos/${tortaId}/modelo`)
      .attach("modelo", modelo, { filename: "torta.glb", contentType: "model/gltf-binary" });
    expect(subido.status).toBe(200);
    expect(subido.body.tieneModelo).toBe(true);

    const carta = await request(app).get("/api/v1/publico/tiendas/dulce-a");
    const torta = carta.body.productos.find((p: { id: string }) => p.id === tortaId);
    expect(torta).toMatchObject({ tieneModelo: true });
    const publico = await request(app).get(`/api/v1/publico/tiendas/dulce-a/productos/${tortaId}/modelo.glb`);
    expect(publico.status).toBe(200);
    expect(publico.headers["content-type"]).toContain("model/gltf-binary");

    const invalido = await adminA
      .put(`/api/v1/productos/${tortaId}/modelo`)
      .attach("modelo", Buffer.from("hola"), { filename: "x.glb" });
    expect(invalido.body.error.codigo).toBe("MODELO_INVALIDO");

    expect((await adminA.delete(`/api/v1/productos/${tortaId}/modelo`)).body.tieneModelo).toBe(false);
  });
});
