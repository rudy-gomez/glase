import { describe, expect, it } from "vitest";
import { sumarMeses } from "../../src/shared/dominio/fechas";
import {
  estadoSuscripcion,
  periodoDelPago,
  validarMonto,
} from "../../src/modules/plataforma/dominio/suscripcion";

const HOY = "2026-10-31";

describe("Plataforma · estado de la suscripción (R7)", () => {
  it("clasifica según los días que faltan", () => {
    expect(estadoSuscripcion("ACTIVO", "2026-12-15", HOY)).toEqual({ estado: "ACTIVA", diasRestantes: 45 });
    expect(estadoSuscripcion("ACTIVO", "2026-11-05", HOY).estado).toBe("POR_VENCER");
    expect(estadoSuscripcion("ACTIVO", HOY, HOY).estado).toBe("POR_VENCER");
    expect(estadoSuscripcion("ACTIVO", "2026-10-28", HOY)).toEqual({ estado: "VENCIDA", diasRestantes: -3 });
  });

  it("la suspensión manual pesa más que las fechas", () => {
    expect(estadoSuscripcion("SUSPENDIDO", "2027-01-01", HOY).estado).toBe("SUSPENDIDA");
  });

  it("sin fecha de vencimiento no hay plan contratado", () => {
    expect(estadoSuscripcion("ACTIVO", null, HOY).estado).toBe("SIN_PLAN");
  });
});

describe("Plataforma · periodo de un pago (R8)", () => {
  it("una renovación anticipada empieza al día siguiente del vencimiento", () => {
    expect(periodoDelPago("2026-11-10", HOY, 1)).toEqual({ desde: "2026-11-11", hasta: "2026-12-10" });
  });

  it("si ya venció, el periodo empieza el día del pago", () => {
    expect(periodoDelPago("2026-10-20", HOY, 3)).toEqual({ desde: HOY, hasta: "2027-01-30" });
  });

  it("rechaza meses fuera de rango", () => {
    expect(() => periodoDelPago(null, HOY, 0)).toThrow(
      expect.objectContaining({ codigo: "MESES_INVALIDOS" }),
    );
  });

  it("respeta los fines de mes", () => {
    expect(sumarMeses("2026-01-31", 1)).toBe("2026-02-28");
    expect(sumarMeses("2028-01-31", 1)).toBe("2028-02-29");
  });

  it("valida el monto en soles (R9)", () => {
    expect(validarMonto(119)).toBe(119);
    expect(() => validarMonto(-1)).toThrow();
    expect(() => validarMonto(10.555)).toThrow();
  });
});
