import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { type Escenario, PASSWORD, TOKEN_GOOGLE, app, ingresar, prepararEscenario, prisma } from "./entorno";

let escenario: Escenario;

beforeEach(async () => {
  escenario = await prepararEscenario();
});

afterAll(() => prisma.$disconnect());

describe("API · Acceso · sesión", () => {
  it("inicia sesión con una cookie HttpOnly (CA-11.1)", async () => {
    const respuesta = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "admin@a.pe", password: PASSWORD });

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers["set-cookie"]?.[0]).toMatch(/glase_sid=.+HttpOnly/);
    expect(respuesta.body).not.toHaveProperty("passwordHash");
    expect(respuesta.body.sucursales).toHaveLength(2);
  });

  it("responde igual si el correo no existe o la contraseña es errónea (CA-11.2)", async () => {
    const malCorreo = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "nadie@a.pe", password: PASSWORD });
    const malPassword = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "admin@a.pe", password: "x" });

    expect(malCorreo.status).toBe(401);
    expect(malPassword.body).toEqual(malCorreo.body);
  });

  it("bloquea tras 5 intentos fallidos (CA-11.3)", async () => {
    for (let i = 0; i < 5; i++) {
      await request(app).post("/api/v1/auth/login").send({ email: "admin@a.pe", password: "incorrecta" });
    }

    const respuesta = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "admin@a.pe", password: PASSWORD });
    expect(respuesta.status).toBe(429);
  });

  it("cambiar la contraseña cierra las demás sesiones (CA-11.5)", async () => {
    const telefono = await ingresar("admin@a.pe");
    const computadora = await ingresar("admin@a.pe");

    const cambio = await computadora
      .post("/api/v1/auth/cambiar-password")
      .send({ actual: PASSWORD, nueva: "NuevaClave2026" });

    expect(cambio.status).toBe(204);
    expect((await computadora.get("/api/v1/auth/me")).status).toBe(200);
    expect((await telefono.get("/api/v1/auth/me")).status).toBe(401);
  });

  it("cerrar sesión revoca la cookie (CA-11.6)", async () => {
    const agente = await ingresar("admin@a.pe");

    expect((await agente.post("/api/v1/auth/logout")).status).toBe(204);
    expect((await agente.get("/api/v1/auth/me")).status).toBe(401);
  });

  it("la sesión dura un año (R3)", async () => {
    const respuesta = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "admin@a.pe", password: PASSWORD });

    expect(respuesta.headers["set-cookie"]?.[0]).toContain(`Max-Age=${365 * 24 * 3600}`);
  });

  it("entrega el ID de cliente de Google para dibujar el botón", async () => {
    const respuesta = await request(app).get("/api/v1/auth/google");

    expect(respuesta.body).toEqual({ clientId: "prueba.apps.googleusercontent.com" });
  });

  it("ingresa con Google sin exigir la contraseña temporal (CA-11.7)", async () => {
    await prisma.usuario.update({ where: { email: "admin@a.pe" }, data: { debeCambiarPassword: true } });
    const agente = request.agent(app);

    const respuesta = await agente.post("/api/v1/auth/google").send({ credencial: `${TOKEN_GOOGLE}Admin@A.pe` });

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers["set-cookie"]?.[0]).toMatch(/glase_sid=.+HttpOnly/);
    expect(respuesta.body).toMatchObject({ email: "admin@a.pe", debeCambiarPassword: false });
    expect((await agente.get("/api/v1/personal")).status).toBe(200);

    // Con el formulario, la contraseña temporal se sigue exigiendo.
    const conFormulario = await ingresar("admin@a.pe");
    expect((await conFormulario.get("/api/v1/auth/me")).body.debeCambiarPassword).toBe(true);
    expect((await conFormulario.get("/api/v1/personal")).status).toBe(403);
  });

  it("Google no crea cuentas: rechaza correos que no están registrados", async () => {
    const respuesta = await request(app)
      .post("/api/v1/auth/google")
      .send({ credencial: `${TOKEN_GOOGLE}desconocido@gmail.com` });

    expect(respuesta.status).toBe(401);
    expect(respuesta.body.error.codigo).toBe("CUENTA_NO_REGISTRADA");
    expect(await prisma.usuario.count({ where: { email: "desconocido@gmail.com" } })).toBe(0);
  });

  it("rechaza un token de Google inválido o de un usuario desactivado", async () => {
    const invalido = await request(app).post("/api/v1/auth/google").send({ credencial: "x".repeat(40) });
    await prisma.usuario.update({ where: { email: "empleado@a.pe" }, data: { activo: false } });
    const desactivado = await request(app)
      .post("/api/v1/auth/google")
      .send({ credencial: `${TOKEN_GOOGLE}empleado@a.pe` });

    expect(invalido.status).toBe(401);
    expect(desactivado.status).toBe(401);
  });

  it("rechaza solicitudes que modifican datos desde otro origen", async () => {
    const agente = await ingresar("admin@a.pe");

    const respuesta = await agente
      .post("/api/v1/sucursales")
      .set("Origin", "https://sitio-malicioso.com")
      .send({ nombre: "Falsa" });

    expect(respuesta.status).toBe(403);
  });

  it("permite iniciar sesión desde Swagger servido en el mismo origen", async () => {
    const respuesta = await request(app)
      .post("/api/v1/auth/login")
      .set("Host", "localhost:4000")
      .set("Origin", "http://localhost:4000")
      .send({ email: "admin@a.pe", password: PASSWORD });

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers["set-cookie"]?.[0]).toContain("glase_sid=");
  });
});

describe("API · Acceso · personal y turnos", () => {
  it("registra un empleado con credencial temporal (CA-02.5)", async () => {
    const adminA = await ingresar("admin@a.pe");

    const respuesta = await adminA.post("/api/v1/personal").send({
      nombre: "Carla Ríos",
      email: "carla@a.pe",
      sucursalIds: [escenario.negocioA.sucursalId],
      permisos: ["inventario.consultar"],
    });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.credencialTemporal).toBeTruthy();
    expect(respuesta.body.empleado.permisos).toEqual(["inventario.consultar"]);
  });

  it("no asigna sucursales de otro negocio", async () => {
    const adminA = await ingresar("admin@a.pe");

    const respuesta = await adminA.post("/api/v1/personal").send({
      nombre: "Intruso",
      email: "intruso@a.pe",
      sucursalIds: [escenario.negocioB.sucursalId],
    });

    expect(respuesta.status).toBe(422);
  });

  it("restablecer el acceso cierra las sesiones del empleado (CA-02.6)", async () => {
    const adminA = await ingresar("admin@a.pe");
    const empleado = await ingresar("empleado@a.pe");
    const { id } = (await prisma.usuario.findUnique({ where: { email: "empleado@a.pe" } }))!;

    const respuesta = await adminA.post(`/api/v1/personal/${id}/restablecer`);

    expect(respuesta.status).toBe(200);
    expect((await empleado.get("/api/v1/auth/me")).status).toBe(401);
  });

  it("rechaza un turno cruzado con otro del mismo empleado (CA-02.7)", async () => {
    const adminA = await ingresar("admin@a.pe");
    const { id } = (await prisma.usuario.findUnique({ where: { email: "empleado@a.pe" } }))!;
    const turno = (inicio: string, fin: string) =>
      adminA
        .post("/api/v1/turnos")
        .send({ usuarioId: id, sucursalId: escenario.negocioA.sucursalId, inicio, fin });

    expect((await turno("2026-11-02T12:00:00Z", "2026-11-02T20:00:00Z")).status).toBe(201);

    const cruzado = await turno("2026-11-02T18:00:00Z", "2026-11-02T23:00:00Z");
    expect(cruzado.status).toBe(409);
    expect(cruzado.body.error.codigo).toBe("TURNO_CRUZADO");
  });

  it("el administrador no ve personal de otro negocio (AC04)", async () => {
    const adminB = await ingresar("admin@b.pe");

    const respuesta = await adminB.get("/api/v1/personal");

    expect(respuesta.body.datos.map((p: { email: string }) => p.email)).toEqual(["admin@b.pe"]);
  });

  it("filtra el personal por rol y por sucursal", async () => {
    const adminA = await ingresar("admin@a.pe");
    const correos = (r: { body: { datos: { email: string }[] } }) => r.body.datos.map((p) => p.email);

    const empleados = await adminA.get("/api/v1/personal").query({ rol: "EMPLEADO" });
    expect(empleados.status).toBe(200);
    expect(correos(empleados)).toContain("empleado@a.pe");
    expect(correos(empleados)).not.toContain("admin@a.pe");

    const deLaSucursal = await adminA
      .get("/api/v1/personal")
      .query({ sucursalId: escenario.negocioA.sucursalId, buscar: "a.pe" });
    expect(correos(deLaSucursal)).toEqual(expect.arrayContaining(["admin@a.pe", "empleado@a.pe"]));
  });

  it("un empleado no puede gestionar personal", async () => {
    const empleado = await ingresar("empleado@a.pe");
    expect((await empleado.get("/api/v1/personal")).status).toBe(403);
  });
});
