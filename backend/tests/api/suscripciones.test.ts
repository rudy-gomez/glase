import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { fechaEnLima, sumarDias } from "../../src/shared/dominio/fechas";
import { type Escenario, ingresar, prepararEscenario, prisma } from "./entorno";

let escenario: Escenario;
const hoy = () => fechaEnLima(new Date());

beforeEach(async () => {
  escenario = await prepararEscenario();

  // El negocio A tiene el plan y le quedan 3 días.
  await prisma.negocio.update({
    where: { id: escenario.negocioA.id },
    data: {
      planId: escenario.planId,
      suscripcionInicio: new Date(`${sumarDias(hoy(), -27)}T00:00:00Z`),
      suscripcionVence: new Date(`${sumarDias(hoy(), 3)}T00:00:00Z`),
    },
  });
});

afterAll(() => prisma.$disconnect());

describe("API · Plataforma · suscripciones", () => {
  it("registrar un pago extiende la vigencia sin perder días (CA-01.5)", async () => {
    const superadmin = await ingresar("super@test.pe");

    const respuesta = await superadmin
      .post(`/api/v1/plataforma/negocios/${escenario.negocioA.id}/pagos`)
      .send({ meses: 2, metodo: "YAPE", referencia: "OP-123" });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body).toMatchObject({ monto: 100, meses: 2, periodoDesde: sumarDias(hoy(), 4) });

    const detalle = await superadmin.get(`/api/v1/plataforma/negocios/${escenario.negocioA.id}`);
    expect(detalle.body.suscripcionVence).toBe(respuesta.body.periodoHasta);
    expect(detalle.body.estadoSuscripcion).toBe("ACTIVA");
    expect(detalle.body.pagos).toHaveLength(1);
  });

  it("el resumen cuenta los negocios por estado e ingresos del mes (CA-01.6)", async () => {
    const superadmin = await ingresar("super@test.pe");
    await superadmin
      .post(`/api/v1/plataforma/negocios/${escenario.negocioA.id}/pagos`)
      .send({ meses: 1, metodo: "EFECTIVO" });

    const { body } = await superadmin.get("/api/v1/plataforma/resumen");

    expect(body.negocios).toMatchObject({ total: 2, activas: 1, sinPlan: 1 });
    expect(body.ingresos.mesActual).toBe(50);
    expect(body.ingresos.porMes).toHaveLength(6);
  });

  it("filtra los negocios que están por vencer", async () => {
    const superadmin = await ingresar("super@test.pe");

    const { body } = await superadmin.get("/api/v1/plataforma/negocios?estado=POR_VENCER");

    expect(body.datos.map((n: { id: string }) => n.id)).toEqual([escenario.negocioA.id]);
    expect(body.datos[0].diasRestantes).toBe(3);
  });

  it("no se registra un pago con fecha futura", async () => {
    const superadmin = await ingresar("super@test.pe");

    const respuesta = await superadmin
      .post(`/api/v1/plataforma/negocios/${escenario.negocioA.id}/pagos`)
      .send({ meses: 1, metodo: "EFECTIVO", fechaPago: sumarDias(hoy(), 1) });

    expect(respuesta.body.error.codigo).toBe("FECHA_FUTURA");
  });

  it("cambiar de plan aplica sus límites, sin bajar de lo registrado", async () => {
    const superadmin = await ingresar("super@test.pe");
    const { body: grande } = await superadmin
      .post("/api/v1/plataforma/planes")
      .send({ nombre: "Grande", precioMensual: 200, limiteSucursales: 10, limiteUsuarios: 50 });
    const { body: chico } = await superadmin
      .post("/api/v1/plataforma/planes")
      .send({ nombre: "Chico", precioMensual: 20, limiteSucursales: 1, limiteUsuarios: 5 });

    const sube = await superadmin
      .patch(`/api/v1/plataforma/negocios/${escenario.negocioA.id}`)
      .send({ planId: grande.id });
    expect(sube.body).toMatchObject({ limiteSucursales: 10, limiteUsuarios: 50 });

    // El negocio A ya tiene 2 sucursales: un plan de 1 sucursal no le alcanza.
    const baja = await superadmin
      .patch(`/api/v1/plataforma/negocios/${escenario.negocioA.id}`)
      .send({ planId: chico.id });
    expect(baja.body.error.codigo).toBe("LIMITE_INVALIDO");
  });

  it("solo el superadministrador ve pagos y planes (AC04)", async () => {
    const adminA = await ingresar("admin@a.pe");

    expect((await adminA.get("/api/v1/plataforma/pagos")).status).toBe(403);
    expect((await adminA.get("/api/v1/plataforma/planes")).status).toBe(403);
  });
});

describe("API · Inventario · tendencia", () => {
  it("devuelve un día por fecha, también los días sin movimientos", async () => {
    const adminA = await ingresar("admin@a.pe");

    const { body } = await adminA.get(
      `/api/v1/inventario/tendencia?ubicacionId=${escenario.negocioA.tiendaId}&dias=7`,
    );

    expect(body.datos).toHaveLength(7);
    expect(body.datos[6]).toMatchObject({ fecha: hoy(), ingresos: 0, mermas: 0 });
  });
});
