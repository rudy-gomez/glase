import { describe, expect, it } from "vitest";
import { diasDelPeriodo, validarPeriodo } from "../../src/modules/reportes/dominio/periodo";

describe("Reportes · periodo (R1, R2)", () => {
  it("acepta un periodo válido, incluido un solo día", () => {
    expect(validarPeriodo({ desde: "2026-11-01", hasta: "2026-11-30" })).toEqual({
      desde: "2026-11-01",
      hasta: "2026-11-30",
    });
    expect(() => validarPeriodo({ desde: "2026-11-27", hasta: "2026-11-27" })).not.toThrow();
  });

  it("rechaza fechas invertidas y periodos de más de un año", () => {
    expect(() => validarPeriodo({ desde: "2026-11-30", hasta: "2026-11-01" })).toThrow("periodo válido");
    expect(() => validarPeriodo({ desde: "2025-01-01", hasta: "2026-11-30" })).toThrow();
  });

  it("lista todos los días del periodo, cruzando meses", () => {
    expect(diasDelPeriodo({ desde: "2026-11-29", hasta: "2026-12-02" })).toEqual([
      "2026-11-29",
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
    ]);
  });
});
