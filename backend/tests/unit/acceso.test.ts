import { describe, expect, it } from "vitest";
import type { Actor } from "../../src/shared/dominio/actor";
import { generarCredencialTemporal, validarPassword } from "../../src/modules/acceso/dominio/password";
import { operaEnSucursal, tienePermiso } from "../../src/modules/acceso/dominio/permisos";
import { seCruzan, validarTurno } from "../../src/modules/acceso/dominio/turno";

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
