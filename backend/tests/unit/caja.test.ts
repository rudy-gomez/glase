import { describe, expect, it } from "vitest";
import {
  type MovimientoImporte,
  diferencia,
  efectivoEsperado,
  formatoSoles,
  puedeRetirar,
  resumirSesion,
  validarTexto,
} from "../../src/modules/caja/dominio/sesion-caja";
import { aCentimos, aSoles, sumar } from "../../src/shared/dominio/importe";

const cobro = (metodo: MovimientoImporte["metodo"], importe: number): MovimientoImporte => ({
  tipo: "COBRO",
  metodo,
  importe,
});

describe("Importes en céntimos (R1)", () => {
  it("convierte soles a céntimos sin errores de redondeo", () => {
    expect(aCentimos(12.3)).toBe(1230);
    expect(aCentimos(0.1) + aCentimos(0.2)).toBe(30);
    expect(aSoles(1230)).toBe(12.3);
  });

  it("rechaza más de dos decimales, negativos, cero y valores enormes", () => {
    expect(() => aCentimos(10.555)).toThrow("dos decimales");
    expect(() => aCentimos(-5)).toThrow();
    expect(() => aCentimos(0)).toThrow();
    expect(() => aCentimos(Number.NaN)).toThrow();
    expect(() => aCentimos(2_000_000)).toThrow();
  });

  it("acepta cero solo cuando se permite (fondo inicial, efectivo contado)", () => {
    expect(aCentimos(0, { permitirCero: true })).toBe(0);
    expect(() => aCentimos(-1, { permitirCero: true })).toThrow("0 o mayor");
  });

  it("suma listas de importes", () => {
    expect(sumar([100, 250, -50])).toBe(300);
    expect(sumar([])).toBe(0);
  });
});

describe("Caja · efectivo esperado y diferencia (CA-06.7, R7)", () => {
  const movimientos: MovimientoImporte[] = [
    cobro("EFECTIVO", 25_000),
    cobro("YAPE", 9_000),
    { tipo: "VUELTO", metodo: "EFECTIVO", importe: -1_000 },
    { tipo: "RETIRO", metodo: "EFECTIVO", importe: -20_000 },
  ];

  it("suma el fondo y solo los movimientos en efectivo", () => {
    // 100 + 250 − 10 − 200 = 140; el Yape no está en el cajón.
    expect(efectivoEsperado(10_000, movimientos)).toBe(14_000);
  });

  it("calcula sobrante y faltante", () => {
    expect(diferencia(13_800, 14_000)).toBe(-200);
    expect(diferencia(14_050, 14_000)).toBe(50);
    expect(diferencia(14_000, 14_000)).toBe(0);
  });

  it("resume cobros por método, vuelto y retiros (CA-06.6)", () => {
    const resumen = resumirSesion(10_000, [
      ...movimientos,
      { tipo: "ENTREGA", metodo: "EFECTIVO", importe: -500 },
      { tipo: "DEVOLUCION", metodo: "YAPE", importe: -4_500 },
    ]);

    expect(resumen.porMetodo).toEqual([
      { metodo: "EFECTIVO", cobros: 25_000, devoluciones: 0 },
      { metodo: "YAPE", cobros: 9_000, devoluciones: 4_500 },
    ]);
    expect(resumen.vuelto).toBe(1_000);
    expect(resumen.retiros).toBe(20_500);
    expect(resumen.efectivoEsperado).toBe(13_500);
  });

  it("una sesión sin movimientos solo tiene su fondo", () => {
    expect(resumirSesion(5_000, [])).toEqual({
      porMetodo: [],
      vuelto: 0,
      retiros: 0,
      efectivoEsperado: 5_000,
    });
  });
});

describe("Caja · retiros y textos (CA-07.2, R4)", () => {
  it("no permite retirar más de lo que hay", () => {
    expect(puedeRetirar(12_000, 12_000)).toBe(true);
    expect(puedeRetirar(15_000, 12_000)).toBe(false);
  });

  it("formatea soles con dos decimales", () => {
    expect(formatoSoles(12_000)).toBe("120.00");
    expect(formatoSoles(5)).toBe("0.05");
  });

  it("limpia espacios y valida el largo", () => {
    expect(validarTexto("  María   Quispe ", "receptor", 3, 80)).toBe("María Quispe");
    expect(() => validarTexto("ab", "receptor", 3, 80)).toThrow("entre 3 y 80");
    expect(() => validarTexto("x".repeat(121), "motivo", 3, 120)).toThrow();
  });
});
