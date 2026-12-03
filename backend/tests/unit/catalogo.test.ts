import { describe, expect, it } from "vitest";
import { normalizarCodigoBarras } from "../../src/modules/catalogo/dominio/codigo-barras";
import { detectarFormatoImagen } from "../../src/modules/catalogo/dominio/imagen";
import { prepararProducto, validarPrecio } from "../../src/modules/catalogo/dominio/producto";

describe("Catálogo · precio (R1)", () => {
  it("acepta soles con hasta 2 decimales", () => {
    expect(validarPrecio(65.5)).toBe(65.5);
    expect(validarPrecio(0.1 + 0.2)).toBe(0.3);
  });

  it.each([0, -3, 2.555, Number.NaN, 100_000])("rechaza %s", (precio) => {
    expect(() => validarPrecio(precio)).toThrow(expect.objectContaining({ codigo: "PRECIO_INVALIDO" }));
  });
});

describe("Catálogo · código de barras (R3)", () => {
  it("es opcional: vacío o ausente queda como null (CA-03.3)", () => {
    expect(normalizarCodigoBarras(undefined)).toBeNull();
    expect(normalizarCodigoBarras("   ")).toBeNull();
  });

  it("quita espacios y guiones", () => {
    expect(normalizarCodigoBarras("775 0182-000017")).toBe("7750182000017");
  });

  it.each(["1234567", "123456789012345", "77501820A0017"])("rechaza «%s»", (codigo) => {
    expect(() => normalizarCodigoBarras(codigo)).toThrow(
      expect.objectContaining({ codigo: "CODIGO_INVALIDO" }),
    );
  });
});

describe("Catálogo · producto", () => {
  it("prepara el nombre para buscar sin tildes ni mayúsculas", () => {
    const producto = prepararProducto({ nombre: "  Torta de  Lúcuma ", categoriaId: "c1", precio: 70 });

    expect(producto.nombre).toBe("Torta de Lúcuma");
    expect(producto.nombreBusqueda).toBe("torta de lucuma");
    expect(producto.unidad).toBe("UNIDAD");
    expect(producto.perecible).toBe(true);
  });
});

describe("Catálogo · foto (CA-03.4)", () => {
  it("reconoce JPEG, PNG y WebP por su firma", () => {
    expect(detectarFormatoImagen(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(detectarFormatoImagen(Buffer.from("89504e470d0a1a0a00", "hex"))).toBe("image/png");
    expect(detectarFormatoImagen(Buffer.from("RIFF0000WEBPVP8 ", "ascii"))).toBe("image/webp");
  });

  it("rechaza un archivo que solo dice ser imagen", () => {
    expect(() => detectarFormatoImagen(Buffer.from("<svg></svg>"))).toThrow(
      expect.objectContaining({ codigo: "IMAGEN_INVALIDA" }),
    );
  });
});

describe("Catálogo · unidad personalizada (R6)", () => {
  const base = { nombre: "Alfajores", categoriaId: "c1", precio: 12 };

  it("con unidad OTRO guarda el nombre de la unidad, limpio y en minúsculas", () => {
    const producto = prepararProducto({ ...base, unidad: "OTRO", unidadNombre: "  Docena " });
    expect(producto.unidad).toBe("OTRO");
    expect(producto.unidadNombre).toBe("docena");
  });

  it("con unidad OTRO exige el nombre de la unidad", () => {
    expect(() => prepararProducto({ ...base, unidad: "OTRO", unidadNombre: " " })).toThrow(
      expect.objectContaining({ codigo: "UNIDAD_INVALIDA" }),
    );
  });

  it("con las unidades conocidas no guarda nombre", () => {
    expect(prepararProducto({ ...base, unidad: "KG", unidadNombre: "docena" }).unidadNombre).toBeNull();
  });
});
