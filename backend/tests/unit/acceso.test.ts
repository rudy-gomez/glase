import { createSign, generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "../../src/shared/dominio/actor";
import { generarCredencialTemporal, validarPassword } from "../../src/modules/acceso/dominio/password";
import { operaEnSucursal, tienePermiso } from "../../src/modules/acceso/dominio/permisos";
import { seCruzan, validarTurno } from "../../src/modules/acceso/dominio/turno";
import { VerificadorGoogleJwt } from "../../src/modules/acceso/infraestructura/verificador-google";

const actor = (rol: Actor["rol"], permisos: string[] = [], sucursalIds: string[] = []): Actor => ({
  usuarioId: "u1",
  nombre: "Prueba",
  rol,
  negocioId: rol === "SUPERADMIN" ? null : "n1",
  permisos,
  sucursalIds,
});

const hora = (h: number) => new Date(`2026-11-02T${String(h).padStart(2, "0")}:00:00Z`);

describe("Acceso · contraseñas (R1)", () => {
  it("acepta letras y números de 8 caracteres o más", () => {
    expect(() => validarPassword("Dulce2026")).not.toThrow();
  });

  it.each(["corta1", "solo-letras", "12345678", "a".repeat(71) + "12"])("rechaza «%s»", (password) => {
    expect(() => validarPassword(password)).toThrow(expect.objectContaining({ codigo: "PASSWORD_DEBIL" }));
  });

  it("genera credenciales temporales que cumplen la política", () => {
    for (let i = 0; i < 20; i++) {
      expect(() => validarPassword(generarCredencialTemporal())).not.toThrow();
    }
  });
});

describe("Acceso · permisos", () => {
  it("el administrador tiene todos los permisos de su negocio", () => {
    expect(tienePermiso(actor("ADMIN"), "inventario.ajustar")).toBe(true);
  });

  it("el empleado solo tiene los permisos otorgados", () => {
    const empleado = actor("EMPLEADO", ["inventario.consultar"]);

    expect(tienePermiso(empleado, "inventario.consultar")).toBe(true);
    expect(tienePermiso(empleado, "inventario.merma")).toBe(false);
  });

  it("el superadministrador no opera dentro de los negocios", () => {
    expect(tienePermiso(actor("SUPERADMIN"), "catalogo.gestionar")).toBe(false);
  });

  it("el empleado solo opera en sus sucursales", () => {
    const empleado = actor("EMPLEADO", [], ["s1"]);

    expect(operaEnSucursal(empleado, "s1")).toBe(true);
    expect(operaEnSucursal(empleado, "s2")).toBe(false);
  });
});

describe("Acceso · turnos (CA-02.7, CA-02.8)", () => {
  it("acepta un turno de 8 horas", () => {
    expect(() => validarTurno({ inicio: hora(7), fin: hora(15) })).not.toThrow();
  });

  it("rechaza un fin anterior al inicio o más de 16 horas", () => {
    expect(() => validarTurno({ inicio: hora(15), fin: hora(7) })).toThrow();
    expect(() => validarTurno({ inicio: hora(0), fin: new Date("2026-11-02T17:00:00Z") })).toThrow();
  });

  it("detecta turnos que se cruzan, pero no los que solo se tocan", () => {
    const manana = { inicio: hora(7), fin: hora(15) };

    expect(seCruzan(manana, { inicio: hora(14), fin: hora(20) })).toBe(true);
    expect(seCruzan(manana, { inicio: hora(15), fin: hora(22) })).toBe(false);
  });
});

describe("Acceso · verificador de Google (CA-11.7)", () => {
  const CLIENTE = "glase.apps.googleusercontent.com";
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: "jwk" }), kid: "clave-1", alg: "RS256", use: "sig" };

  const firmar = (datos: Record<string, unknown>, kid = "clave-1") => {
    const b64 = (valor: object) => Buffer.from(JSON.stringify(valor)).toString("base64url");
    const contenido = `${b64({ alg: "RS256", kid, typ: "JWT" })}.${b64(datos)}`;
    return `${contenido}.${createSign("RSA-SHA256").update(contenido).sign(privateKey).toString("base64url")}`;
  };
  const vigente = () => ({
    iss: "https://accounts.google.com",
    aud: CLIENTE,
    exp: Math.floor(Date.now() / 1000) + 600,
    email: "maria@gmail.com",
    email_verified: true,
  });

  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ keys: [jwk] }), { headers: { "cache-control": "max-age=60" } })),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it("acepta un token firmado por Google para esta app", async () => {
    const verificador = new VerificadorGoogleJwt(CLIENTE);

    expect(await verificador.verificar(firmar(vigente()))).toEqual({ email: "maria@gmail.com" });
  });

  it.each([
    ["de otra app", { aud: "otra.apps.googleusercontent.com" }],
    ["vencido", { exp: Math.floor(Date.now() / 1000) - 3600 }],
    ["de otro emisor", { iss: "https://falso.com" }],
    ["sin correo verificado", { email_verified: false }],
  ])("rechaza un token %s", async (_caso, cambio) => {
    expect(await new VerificadorGoogleJwt(CLIENTE).verificar(firmar({ ...vigente(), ...cambio }))).toBeNull();
  });

  it("rechaza firmas alteradas, claves desconocidas y textos que no son tokens", async () => {
    const verificador = new VerificadorGoogleJwt(CLIENTE);
    const [cabecera, , firma] = firmar(vigente()).split(".");
    const alterado = `${cabecera}.${Buffer.from(JSON.stringify({ ...vigente(), email: "intruso@gmail.com" })).toString("base64url")}.${firma}`;

    expect(await verificador.verificar(alterado)).toBeNull();
    expect(await verificador.verificar(firmar(vigente(), "otra-clave"))).toBeNull();
    expect(await verificador.verificar("no-es-un-token")).toBeNull();
  });
});
