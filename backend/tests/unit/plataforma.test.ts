import { describe, expect, it } from "vitest";
import {
  nombreDeTienda,
  verificarCupoDeSucursales,
  verificarNuevoLimite,
} from "../../src/modules/plataforma/dominio/negocio";

describe("Plataforma · reglas del negocio", () => {
  it("permite registrar sucursales mientras haya cupo (R2)", () => {
    expect(() => verificarCupoDeSucursales(2, 3)).not.toThrow();
  });

  it("rechaza una sucursal más allá del límite (CA-02.2)", () => {
    expect(() => verificarCupoDeSucursales(3, 3)).toThrow(
      expect.objectContaining({ codigo: "LIMITE_SUCURSALES" }),
    );
  });

  it("no deja bajar el límite por debajo de lo registrado", () => {
    expect(() => verificarNuevoLimite(1, 2, "sucursales")).toThrow(
      expect.objectContaining({ codigo: "LIMITE_INVALIDO" }),
    );
  });

  it("rechaza límites fuera de rango", () => {
    expect(() => verificarNuevoLimite(0, 0, "sucursales")).toThrow();
    expect(() => verificarNuevoLimite(501, 0, "usuarios")).toThrow();
  });

  it("nombra la ubicación de tienda según su sucursal (R3)", () => {
    expect(nombreDeTienda("Centro")).toBe("Tienda Centro");
  });
});
