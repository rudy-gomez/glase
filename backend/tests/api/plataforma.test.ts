import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { type Escenario, ingresar, prepararEscenario, prisma } from "./entorno";

let escenario: Escenario;

beforeEach(async () => {
  escenario = await prepararEscenario();
});

afterAll(() => prisma.$disconnect());

describe("API · Plataforma · negocios", () => {
  it("el superadministrador registra un negocio con su administrador (CA-01.1)", async () => {
    const superadmin = await ingresar("super@test.pe");

    const respuesta = await superadmin.post("/api/v1/plataforma/negocios").send({
      nombre: "Dulcería Nueva",
      planId: escenario.planId,
      administrador: { nombre: "Ana Torres", email: "ana@nueva.pe" },
    });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.negocio.estado).toBe("ACTIVO");
    expect(respuesta.body.administrador.credencialTemporal).toMatch(/^\w+-\d{4}-\w{2}$/);

    // La credencial temporal sirve para ingresar, pero obliga a cambiarla (CA-11.4).
    const ana = await ingresar("ana@nueva.pe", respuesta.body.administrador.credencialTemporal);
    const bloqueado = await ana.get("/api/v1/sucursales");
    expect(bloqueado.body.error.codigo).toBe("CAMBIO_PASSWORD_REQUERIDO");
  });

  it("rechaza un correo de administrador en uso sin crear el negocio (CA-01.2)", async () => {
    const superadmin = await ingresar("super@test.pe");

    const respuesta = await superadmin.post("/api/v1/plataforma/negocios").send({
      nombre: "Repetido",
      planId: escenario.planId,
      administrador: { nombre: "Otra", email: "admin@a.pe" },
    });

    expect(respuesta.status).toBe(409);
    expect(await prisma.negocio.count({ where: { nombre: "Repetido" } })).toBe(0);
  });

  it("suspender un negocio cierra las sesiones de sus usuarios (CA-01.3)", async () => {
    const superadmin = await ingresar("super@test.pe");
    const adminA = await ingresar("admin@a.pe");

    await superadmin
      .patch(`/api/v1/plataforma/negocios/${escenario.negocioA.id}`)
      .send({ estado: "SUSPENDIDO" });

    expect((await adminA.get("/api/v1/auth/me")).status).toBe(401);
  });

  it("solo el superadministrador administra negocios (CA-01.4)", async () => {
    const adminA = await ingresar("admin@a.pe");
    expect((await adminA.get("/api/v1/plataforma/negocios")).status).toBe(403);
  });
});

describe("API · Plataforma · sucursales", () => {
  it("crea la sucursal junto con su ubicación de tienda (CA-02.1)", async () => {
    const adminA = await ingresar("admin@a.pe");

    const respuesta = await adminA
      .post("/api/v1/sucursales")
      .send({ nombre: "Sur", direccion: "Av. Sur 10" });

    expect(respuesta.status).toBe(201);
    const tienda = await prisma.ubicacion.findUnique({ where: { id: respuesta.body.ubicacionId } });
    expect(tienda?.tipo).toBe("TIENDA");
  });

  it("respeta el límite de sucursales (CA-02.2)", async () => {
    const adminA = await ingresar("admin@a.pe");

    await adminA.post("/api/v1/sucursales").send({ nombre: "Sur" });
    const respuesta = await adminA.post("/api/v1/sucursales").send({ nombre: "Este" });

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error.codigo).toBe("LIMITE_SUCURSALES");
  });

  it("registra un almacén sin sucursal (CA-02.3)", async () => {
    const adminA = await ingresar("admin@a.pe");

    const respuesta = await adminA.post("/api/v1/ubicaciones").send({ nombre: "Taller central" });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body).toMatchObject({ tipo: "ALMACEN", sucursalId: null });
  });

  it("no permite tocar sucursales de otro negocio (CA-02.4)", async () => {
    const adminA = await ingresar("admin@a.pe");

    const respuesta = await adminA
      .patch(`/api/v1/sucursales/${escenario.negocioB.sucursalId}`)
      .send({ nombre: "Ajena" });

    expect(respuesta.status).toBe(404);
  });

  it("el empleado solo ve sus sucursales", async () => {
    const empleado = await ingresar("empleado@a.pe");

    const respuesta = await empleado.get("/api/v1/sucursales");

    expect(respuesta.body.datos.map((s: { id: string }) => s.id)).toEqual([escenario.negocioA.sucursalId]);
  });
});
