import { describe, expect, it } from "vitest";
import {
  agruparPagos,
  devolucionesDe,
  liquidarPagos,
  totalDe,
  validarLineas,
  valorizar,
} from "../../src/modules/ventas/dominio/venta";

const torta = { nombre: "Torta de chocolate", precio: 4_500 };
const cafe = { nombre: "Café", precio: 650 };

describe("Ventas · líneas (R1, R2)", () => {
  it("acepta cantidades enteras positivas", () => {
    expect(() => validarLineas([{ productoId: "a", cantidad: 2 }])).not.toThrow();
  });

  it("rechaza una venta vacía, cantidades inválidas y productos repetidos", () => {
    expect(() => validarLineas([])).toThrow("al menos un producto");
    expect(() => validarLineas([{ productoId: "a", cantidad: 0 }])).toThrow("enteros mayores a 0");
    expect(() => validarLineas([{ productoId: "a", cantidad: 1.5 }])).toThrow();
    expect(() => validarLineas([{ productoId: "a", cantidad: 20_000 }])).toThrow();
    expect(() =>
      validarLineas([
        { productoId: "a", cantidad: 1 },
        { productoId: "a", cantidad: 2 },
      ]),
    ).toThrow("una sola vez");
  });

  it("toma nombre y precio del catálogo y calcula el subtotal", () => {
    expect(valorizar({ productoId: "a", cantidad: 2 }, torta)).toEqual({
      productoId: "a",
      cantidad: 2,
      nombre: "Torta de chocolate",
      precioUnitario: 4_500,
      subtotal: 9_000,
    });
  });

  it("suma el total de las líneas sin errores de redondeo", () => {
    const lineas = [
      valorizar({ productoId: "a", cantidad: 2 }, torta),
      valorizar({ productoId: "b", cantidad: 3 }, cafe),
    ];
    expect(totalDe(lineas)).toBe(10_950);
  });
});

describe("Ventas · pagos y vuelto (R8)", () => {
  it("calcula el vuelto del efectivo (CA-06.11)", () => {
    expect(liquidarPagos(9_000, [{ metodo: "EFECTIVO", importe: 10_000 }])).toEqual({ vuelto: 1_000 });
  });

  it("pago exacto con tarjeta no tiene vuelto", () => {
    expect(liquidarPagos(9_000, [{ metodo: "TARJETA", importe: 9_000 }])).toEqual({ vuelto: 0 });
  });

  it("rechaza pagos que no cubren el total (CA-06.14)", () => {
    expect(() => liquidarPagos(9_000, [{ metodo: "EFECTIVO", importe: 8_000 }])).toThrow("Faltan S/ 10.00");
  });

  it("acepta pago mixto y el exceso sale del efectivo (CA-06.15)", () => {
    const pagos = [
      { metodo: "YAPE" as const, importe: 5_000 },
      { metodo: "EFECTIVO" as const, importe: 5_000 },
    ];
    expect(liquidarPagos(9_000, pagos)).toEqual({ vuelto: 1_000 });
  });

  it("rechaza que un pago no efectivo supere el total", () => {
    expect(() =>
      liquidarPagos(9_000, [
        { metodo: "YAPE", importe: 9_500 },
        { metodo: "EFECTIVO", importe: 1_000 },
      ]),
    ).toThrow("Solo el efectivo");
  });

  it("agrupa pagos del mismo método", () => {
    expect(
      agruparPagos([
        { metodo: "EFECTIVO", importe: 2_000 },
        { metodo: "YAPE", importe: 1_000 },
        { metodo: "EFECTIVO", importe: 500 },
      ]),
    ).toEqual([
      { metodo: "EFECTIVO", importe: 2_500 },
      { metodo: "YAPE", importe: 1_000 },
    ]);
  });
});

describe("Ventas · devoluciones al anular (R10)", () => {
  it("devuelve en efectivo lo pagado menos el vuelto", () => {
    expect(devolucionesDe([{ metodo: "EFECTIVO", importe: 10_000 }], 1_000)).toEqual([
      { metodo: "EFECTIVO", importe: 9_000 },
    ]);
  });

  it("devuelve cada método por separado y omite los que quedaron en cero", () => {
    expect(
      devolucionesDe(
        [
          { metodo: "YAPE", importe: 9_000 },
          { metodo: "EFECTIVO", importe: 500 },
        ],
        500,
      ),
    ).toEqual([{ metodo: "YAPE", importe: 9_000 }]);
  });
});
