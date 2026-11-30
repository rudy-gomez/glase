import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { type Escenario, PASSWORD, app, ingresar, prepararEscenario, prisma } from "./entorno";

let escenario: Escenario;

beforeEach(async () => {
  escenario = await prepararEscenario();
});

afterAll(() => prisma.$disconnect());

async function idDe(email: string) {
  return (await prisma.usuario.findUnique({ where: { email } }))!.id;
}

describe("API · Acceso · edición de personal", () => {
  it("cambia nombre, permisos y sucursales de un empleado", async () => {
    const adminA = await ingresar("admin@a.pe");
    const id = await idDe("empleado@a.pe");

    const respuesta = await adminA.patch(`/api/v1/personal/${id}`).send({
      nombre: "  Empleado Editado  ",
      permisos: ["inventario.consultar", "ventas.registrar"],
      sucursalIds: [escenario.negocioA.sucursalId, escenario.negocioA.otraSucursalId],
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.nombre).toBe("Empleado Editado");
    expect(respuesta.body.permisos).toEqual(["inventario.consultar", "ventas.registrar"]);
    expect(respuesta.body.sucursales).toHaveLength(2);
  });

  it("desactivar a un empleado cierra sus sesiones abiertas", async () => {
    const adminA = await ingresar("admin@a.pe");
    const empleado = await ingresar("empleado@a.pe");

    const respuesta = await adminA.patch(`/api/v1/personal/${await idDe("empleado@a.pe")}`).send({ activo: false });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.activo).toBe(false);
    expect((await empleado.get("/api/v1/auth/me")).status).toBe(401);
  });

  it("no asigna sucursales de otro negocio al editar", async () => {
    const adminA = await ingresar("admin@a.pe");

    const respuesta = await adminA
      .patch(`/api/v1/personal/${await idDe("empleado@a.pe")}`)
      .send({ sucursalIds: [escenario.negocioB.sucursalId] });

    expect(respuesta.status).toBe(422);
  });

  it("no edita personal de otro negocio (AC04)", async () => {
    const adminB = await ingresar("admin@b.pe");

    const respuesta = await adminB.patch(`/api/v1/personal/${await idDe("empleado@a.pe")}`).send({ nombre: "Nombre Ajeno" });

    expect(respuesta.status).toBe(404);
  });

  it("busca personal por nombre o correo", async () => {
    const adminA = await ingresar("admin@a.pe");

    const respuesta = await adminA.get("/api/v1/personal?buscar=cajero");

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.map((p: { email: string }) => p.email)).toEqual(["cajero@a.pe"]);
  });
});

describe("API · Acceso · consulta y eliminación de turnos", () => {
  const rango = "desde=2026-11-01T00:00:00Z&hasta=2026-11-30T00:00:00Z";

  async function programar(email: string, inicio: string, fin: string) {
    const adminA = await ingresar("admin@a.pe");
    const respuesta = await adminA.post("/api/v1/turnos").send({
      usuarioId: await idDe(email),
      sucursalId: escenario.negocioA.sucursalId,
      inicio,
      fin,
    });
    return respuesta.body.id as string;
  }

  it("el administrador ve todos los turnos; el empleado solo los suyos", async () => {
    await programar("empleado@a.pe", "2026-11-02T12:00:00Z", "2026-11-02T20:00:00Z");
    await programar("cajero@a.pe", "2026-11-03T12:00:00Z", "2026-11-03T20:00:00Z");

    const adminA = await ingresar("admin@a.pe");
    const empleado = await ingresar("empleado@a.pe");

    expect((await adminA.get(`/api/v1/turnos?${rango}`)).body.datos).toHaveLength(2);
    expect((await empleado.get(`/api/v1/turnos?${rango}`)).body.datos).toHaveLength(1);
  });

  it("elimina un turno y responde 404 si ya no existe", async () => {
    const id = await programar("empleado@a.pe", "2026-11-02T12:00:00Z", "2026-11-02T20:00:00Z");
    const adminA = await ingresar("admin@a.pe");

    expect((await adminA.delete(`/api/v1/turnos/${id}`)).status).toBe(204);
    expect((await adminA.delete(`/api/v1/turnos/${id}`)).status).toBe(404);
  });
});

describe("API · Acceso · errores al cambiar la contraseña", () => {
  it("rechaza una contraseña actual incorrecta", async () => {
    const adminA = await ingresar("admin@a.pe");

    const respuesta = await adminA
      .post("/api/v1/auth/cambiar-password")
      .send({ actual: "Incorrecta2026", nueva: "NuevaClave2026" });

    expect(respuesta.status).toBe(401);
    expect(respuesta.body.error.codigo).toBe("PASSWORD_ACTUAL_INCORRECTA");
  });

  it("rechaza repetir la misma contraseña", async () => {
    const adminA = await ingresar("admin@a.pe");

    const respuesta = await adminA.post("/api/v1/auth/cambiar-password").send({ actual: PASSWORD, nueva: PASSWORD });

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error.codigo).toBe("PASSWORD_REPETIDA");
  });
});

describe("API · manejo de errores", () => {
  it("responde 400 si el cuerpo no es JSON válido", async () => {
    const respuesta = await request(app)
      .post("/api/v1/auth/login")
      .set("Content-Type", "application/json")
      .send('{"email": ');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.codigo).toBe("JSON_INVALIDO");
  });
});
