import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { type Escenario, ingresar, prepararEscenario, prisma } from "./entorno";

let escenario: Escenario;
let cajaId: string;
let cajeroId: string;

const HORA = 3_600_000;

/** Turno del cajero que empezó hace una hora y termina en cuatro. */
async function turnoEnCurso(sucursalId = escenario.negocioA.sucursalId) {
  const ahora = Date.now();
  await prisma.turno.create({
    data: {
      negocioId: escenario.negocioA.id,
      usuarioId: cajeroId,
      sucursalId,
      inicio: new Date(ahora - HORA),
      fin: new Date(ahora + 4 * HORA),
    },
  });
}

async function abrir(agente: Awaited<ReturnType<typeof ingresar>>, fondoInicial = 100, caja = cajaId) {
  return agente.post("/api/v1/caja/sesiones").send({ cajaId: caja, fondoInicial });
}

/** Simula el cobro en efectivo de una venta (Ventas lo hace dentro de su transacción). */
async function cobroEnEfectivo(sesionId: string, importe: number) {
  await prisma.movimientoCaja.create({
    data: {
      negocioId: escenario.negocioA.id,
      sesionId,
      usuarioId: cajeroId,
      tipo: "COBRO",
      metodo: "EFECTIVO",
      importe,
      ventaId: crypto.randomUUID(),
    },
  });
}

beforeEach(async () => {
  escenario = await prepararEscenario();
  cajeroId = (await prisma.usuario.findUniqueOrThrow({ where: { email: "cajero@a.pe" } })).id;

  const adminA = await ingresar("admin@a.pe");
  const respuesta = await adminA
    .post("/api/v1/cajas")
    .send({ sucursalId: escenario.negocioA.sucursalId, nombre: "Caja 1" });

  expect(respuesta.status).toBe(201);
  cajaId = respuesta.body.id;
});

afterAll(() => prisma.$disconnect());

describe("API · Caja · cajas", () => {
  it("el administrador registra cajas y no repite nombres en la sucursal (CA-06.1)", async () => {
    const adminA = await ingresar("admin@a.pe");

    const repetida = await adminA
      .post("/api/v1/cajas")
      .send({ sucursalId: escenario.negocioA.sucursalId, nombre: "caja 1" });
    expect(repetida.status).toBe(409);
    expect(repetida.body.error.codigo).toBe("CAJA_DUPLICADA");

    const otraSucursal = await adminA
      .post("/api/v1/cajas")
      .send({ sucursalId: escenario.negocioA.otraSucursalId, nombre: "Caja 1" });
    expect(otraSucursal.status).toBe(201);
  });

  it("solo el administrador registra cajas", async () => {
    const cajero = await ingresar("cajero@a.pe");
    const respuesta = await cajero
      .post("/api/v1/cajas")
      .send({ sucursalId: escenario.negocioA.sucursalId, nombre: "Caja 2" });

    expect(respuesta.status).toBe(403);
  });

  it("el empleado solo ve las cajas de sus sucursales", async () => {
    const adminA = await ingresar("admin@a.pe");
    await adminA.post("/api/v1/cajas").send({ sucursalId: escenario.negocioA.otraSucursalId, nombre: "Norte 1" });

    const cajero = await ingresar("cajero@a.pe");
    const { body } = await cajero.get("/api/v1/cajas");

    expect(body.datos.map((caja: { nombre: string }) => caja.nombre)).toEqual(["Caja 1"]);
  });
});

describe("API · Caja · abrir sesión", () => {
  it("abre la caja con su fondo dentro del turno (CA-06.2)", async () => {
    await turnoEnCurso();
    const cajero = await ingresar("cajero@a.pe");

    const respuesta = await abrir(cajero, 100);

    expect(respuesta.status).toBe(201);
    expect(respuesta.body).toMatchObject({
      estado: "ABIERTA",
      fondoInicial: 100,
      efectivoEsperado: 100,
      responsable: { nombre: "Cajero A" },
      caja: { nombre: "Caja 1" },
    });
  });

  it("rechaza abrir una caja ocupada (CA-06.3)", async () => {
    await turnoEnCurso();
    const adminA = await ingresar("admin@a.pe");
    await abrir(adminA);

    const cajero = await ingresar("cajero@a.pe");
    const respuesta = await abrir(cajero);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.error.codigo).toBe("CAJA_OCUPADA");
  });

  it("una persona no abre dos cajas a la vez (CA-06.4)", async () => {
    const adminA = await ingresar("admin@a.pe");
    const otra = await adminA
      .post("/api/v1/cajas")
      .send({ sucursalId: escenario.negocioA.sucursalId, nombre: "Caja 2" });

    await abrir(adminA);
    const respuesta = await abrir(adminA, 50, otra.body.id);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.error.codigo).toBe("SESION_YA_ABIERTA");
  });

  it("el empleado no abre caja fuera de su turno; el administrador sí (CA-06.5)", async () => {
    const cajero = await ingresar("cajero@a.pe");
    const fuera = await abrir(cajero);

    expect(fuera.status).toBe(422);
    expect(fuera.body.error.codigo).toBe("FUERA_DE_TURNO");

    const adminA = await ingresar("admin@a.pe");
    expect((await abrir(adminA)).status).toBe(201);
  });

  it("dos aperturas simultáneas de la misma caja: solo una se acepta (R2)", async () => {
    await turnoEnCurso();
    const [adminA, cajero] = await Promise.all([ingresar("admin@a.pe"), ingresar("cajero@a.pe")]);

    const respuestas = await Promise.all([abrir(adminA), abrir(cajero)]);
    const estados = respuestas.map((r) => r.status).sort();

    expect(estados).toEqual([201, 409]);
    expect(await prisma.sesionCaja.count({ where: { cajaId, cerradaEn: null } })).toBe(1);
  });

  it("rechaza fondos negativos o con más de dos decimales (R1)", async () => {
    const adminA = await ingresar("admin@a.pe");

    expect((await abrir(adminA, -5)).status).toBe(400);
    expect((await abrir(adminA, 10.555)).status).toBe(400);
  });
});

describe("API · Caja · retiros y cierre", () => {
  it("muestra la sesión actual con cobros y efectivo esperado (CA-06.6)", async () => {
    await turnoEnCurso();
    const cajero = await ingresar("cajero@a.pe");
    const { body: sesion } = await abrir(cajero, 100);
    await cobroEnEfectivo(sesion.id, 250);

    const { body } = await cajero.get("/api/v1/caja/sesion-actual");

    expect(body.sesion).toMatchObject({
      id: sesion.id,
      ventas: 1,
      porMetodo: [{ metodo: "EFECTIVO", cobros: 250, devoluciones: 0 }],
      efectivoEsperado: 350,
    });
  });

  it("sin sesión abierta, la sesión actual es null", async () => {
    const adminA = await ingresar("admin@a.pe");
    const { body } = await adminA.get("/api/v1/caja/sesion-actual");

    expect(body.sesion).toBeNull();
  });

  it("registra un retiro con receptor y motivo (CA-07.1)", async () => {
    const adminA = await ingresar("admin@a.pe");
    const { body: sesion } = await abrir(adminA, 100);
    await cobroEnEfectivo(sesion.id, 250);

    const respuesta = await adminA.post(`/api/v1/caja/sesiones/${sesion.id}/retiros`).send({
      tipo: "RETIRO",
      importe: 200,
      receptor: "María Quispe",
      motivo: "Depósito al banco",
    });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body).toMatchObject({ tipo: "RETIRO", importe: -200, receptor: "María Quispe" });

    const { body } = await adminA.get("/api/v1/caja/sesion-actual");
    expect(body.sesion).toMatchObject({ retiros: 200, efectivoEsperado: 150 });
  });

  it("no retira más efectivo del que hay (CA-07.2)", async () => {
    const adminA = await ingresar("admin@a.pe");
    const { body: sesion } = await abrir(adminA, 120);

    const respuesta = await adminA
      .post(`/api/v1/caja/sesiones/${sesion.id}/retiros`)
      .send({ tipo: "ENTREGA", importe: 150, receptor: "Administración", motivo: "Entrega de turno" });

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error.codigo).toBe("EFECTIVO_INSUFICIENTE");
  });

  it("el cajero sin permiso caja.retirar no retira", async () => {
    await turnoEnCurso();
    const cajero = await ingresar("cajero@a.pe");
    const { body: sesion } = await abrir(cajero);

    const respuesta = await cajero
      .post(`/api/v1/caja/sesiones/${sesion.id}/retiros`)
      .send({ tipo: "RETIRO", importe: 10, receptor: "Alguien", motivo: "Prueba" });

    expect(respuesta.status).toBe(403);
  });

  it("cierra con efectivo contado y guarda la diferencia (CA-06.7)", async () => {
    const adminA = await ingresar("admin@a.pe");
    const { body: sesion } = await abrir(adminA, 100);
    await cobroEnEfectivo(sesion.id, 250);
    await adminA
      .post(`/api/v1/caja/sesiones/${sesion.id}/retiros`)
      .send({ tipo: "RETIRO", importe: 200, receptor: "María Quispe", motivo: "Depósito al banco" });

    const respuesta = await adminA
      .post(`/api/v1/caja/sesiones/${sesion.id}/cierre`)
      .send({ efectivoContado: 148 });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toMatchObject({
      estado: "CERRADA",
      efectivoEsperado: 150,
      efectivoContado: 148,
      diferencia: -2,
    });
    expect(respuesta.body.cerradaEn).not.toBeNull();
  });

  it("una sesión cerrada no admite retiros ni otro cierre (CA-07.3, R5)", async () => {
    const adminA = await ingresar("admin@a.pe");
    const { body: sesion } = await abrir(adminA, 50);
    await adminA.post(`/api/v1/caja/sesiones/${sesion.id}/cierre`).send({ efectivoContado: 50 });

    const retiro = await adminA
      .post(`/api/v1/caja/sesiones/${sesion.id}/retiros`)
      .send({ tipo: "RETIRO", importe: 10, receptor: "Alguien", motivo: "Prueba" });
    const cierre = await adminA.post(`/api/v1/caja/sesiones/${sesion.id}/cierre`).send({ efectivoContado: 0 });

    expect(retiro.body.error.codigo).toBe("SESION_NO_ABIERTA");
    expect(cierre.body.error.codigo).toBe("SESION_NO_ABIERTA");
  });

  it("otro empleado no cierra la sesión ajena; el administrador sí (CA-06.8)", async () => {
    await turnoEnCurso();
    const cajero = await ingresar("cajero@a.pe");
    const { body: sesion } = await abrir(cajero);

    await prisma.usuario.update({
      where: { email: "empleado@a.pe" },
      data: { permisos: { push: "caja.operar" } },
    });
    const empleado = await ingresar("empleado@a.pe");
    const ajeno = await empleado.post(`/api/v1/caja/sesiones/${sesion.id}/cierre`).send({ efectivoContado: 100 });
    expect(ajeno.status).toBe(403);

    const adminA = await ingresar("admin@a.pe");
    const admin = await adminA.post(`/api/v1/caja/sesiones/${sesion.id}/cierre`).send({ efectivoContado: 100 });
    expect(admin.status).toBe(200);
  });
});

describe("API · Caja · historial y aislamiento", () => {
  it("lista sesiones con diferencias; el empleado solo ve las suyas (CA-06.9)", async () => {
    await turnoEnCurso();
    const adminA = await ingresar("admin@a.pe");
    const otra = await adminA
      .post("/api/v1/cajas")
      .send({ sucursalId: escenario.negocioA.sucursalId, nombre: "Caja 2" });

    const { body: deAdmin } = await abrir(adminA, 10, otra.body.id);
    await adminA.post(`/api/v1/caja/sesiones/${deAdmin.id}/cierre`).send({ efectivoContado: 12 });

    const cajero = await ingresar("cajero@a.pe");
    await abrir(cajero, 20);

    const todas = await adminA.get(`/api/v1/caja/sesiones?sucursalId=${escenario.negocioA.sucursalId}`);
    expect(todas.body.total).toBe(2);
    expect(todas.body.datos.find((s: { id: string }) => s.id === deAdmin.id)).toMatchObject({ diferencia: 2 });

    const cerradas = await adminA.get("/api/v1/caja/sesiones?estado=CERRADA");
    expect(cerradas.body.total).toBe(1);

    const propias = await cajero.get("/api/v1/caja/sesiones");
    expect(propias.body.datos.map((s: { responsable: { nombre: string } }) => s.responsable.nombre)).toEqual([
      "Cajero A",
    ]);
  });

  it("muestra el detalle con sus movimientos", async () => {
    const adminA = await ingresar("admin@a.pe");
    const { body: sesion } = await abrir(adminA, 100);
    await cobroEnEfectivo(sesion.id, 30);

    const { body } = await adminA.get(`/api/v1/caja/sesiones/${sesion.id}`);

    expect(body.movimientos).toHaveLength(1);
    expect(body.movimientos[0]).toMatchObject({ tipo: "COBRO", metodo: "EFECTIVO", importe: 30 });
  });

  it("otro negocio no ve ni opera la caja (AC04)", async () => {
    const adminA = await ingresar("admin@a.pe");
    const { body: sesion } = await abrir(adminA);

    const adminB = await ingresar("admin@b.pe");
    expect((await adminB.get(`/api/v1/caja/sesiones/${sesion.id}`)).status).toBe(404);
    expect((await adminB.post(`/api/v1/caja/sesiones/${sesion.id}/cierre`).send({ efectivoContado: 0 })).status).toBe(
      404,
    );
    expect((await abrir(adminB)).status).toBe(404);
    expect((await adminB.get("/api/v1/cajas")).body.datos).toEqual([]);
  });
});
