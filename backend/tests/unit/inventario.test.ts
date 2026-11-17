import { describe, expect, it } from "vitest";
import { estadoExistencia, validarMotivo } from "../../src/modules/inventario/dominio/existencia";
import { diasEntre, fechaEnLima } from "../../src/shared/dominio/fechas";
import { type LoteConSaldo, repartirFefo } from "../../src/modules/inventario/dominio/fefo";
import { estadoLote } from "../../src/modules/inventario/dominio/lote";

const HOY = "2026-10-31";

const lote = (id: string, vencimiento: string | null, cantidad: number, minuto = 0): LoteConSaldo => ({
  id,
  vencimiento,
  cantidad,
  creadoEn: new Date(Date.UTC(2026, 9, 30, 8, minuto)),
});

describe("Inventario · FEFO (R3)", () => {
  it("descuenta primero del lote que vence antes (CA-04.5)", () => {
    const lotes = [lote("vence-3", "2026-11-03", 4), lote("vence-1", "2026-11-01", 4)];

    expect(repartirFefo(lotes, 5, HOY)).toEqual([
      { loteId: "vence-1", cantidad: 4 },
      { loteId: "vence-3", cantidad: 1 },
    ]);
  });

  it("deja al final los lotes sin fecha y no usa los vencidos", () => {
    const lotes = [
      lote("sin-fecha", null, 5),
      lote("vencido", "2026-10-30", 5),
      lote("vigente", "2026-11-05", 2),
    ];

    expect(repartirFefo(lotes, 3, HOY)).toEqual([
      { loteId: "vigente", cantidad: 2 },
      { loteId: "sin-fecha", cantidad: 1 },
    ]);
  });

  it("con la misma fecha, sale primero el que ingresó antes", () => {
    const lotes = [lote("despues", "2026-11-02", 3, 30), lote("antes", "2026-11-02", 3, 5)];

    expect(repartirFefo(lotes, 2, HOY)[0]?.loteId).toBe("antes");
  });

  it("rechaza la salida si no alcanza el stock (CA-04.6)", () => {
    expect(() => repartirFefo([lote("a", "2026-11-02", 3)], 5, HOY)).toThrow(
      expect.objectContaining({ codigo: "STOCK_INSUFICIENTE" }),
    );
  });
});

describe("Inventario · vencimientos (R7)", () => {
  it("clasifica los lotes según la fecha", () => {
    expect(estadoLote(null, HOY)).toBe("SIN_VENCIMIENTO");
    expect(estadoLote("2026-10-30", HOY)).toBe("VENCIDO");
    expect(estadoLote("2026-10-31", HOY)).toBe("POR_VENCER");
    expect(estadoLote("2026-11-03", HOY)).toBe("POR_VENCER");
    expect(estadoLote("2026-11-10", HOY)).toBe("VIGENTE");
  });

  it("usa la fecha de Lima, no la de UTC", () => {
    // 1 de noviembre 02:00 UTC todavía es 31 de octubre en Lima.
    expect(fechaEnLima(new Date("2026-11-01T02:00:00Z"))).toBe("2026-10-31");
  });

  it("cuenta los días hasta el vencimiento", () => {
    expect(diasEntre(HOY, "2026-11-02")).toBe(2);
    expect(diasEntre(HOY, "2026-10-29")).toBe(-2);
  });
});

describe("Inventario · existencias (CA-04.2)", () => {
  it("marca bajo mínimo y agotado", () => {
    expect(estadoExistencia(3, 5)).toBe("BAJO_MINIMO");
    expect(estadoExistencia(0, 5)).toBe("AGOTADO");
    expect(estadoExistencia(5, 5)).toBe("NORMAL");
  });

  it("exige un motivo claro (R4)", () => {
    expect(validarMotivo("  Caída en vitrina ")).toBe("Caída en vitrina");
    expect(() => validarMotivo("x")).toThrow(expect.objectContaining({ codigo: "MOTIVO_REQUERIDO" }));
  });
});
