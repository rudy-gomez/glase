import { describe, expect, it } from "vitest";
import { validarModelo3d } from "../../src/modules/catalogo/dominio/modelo3d";
import { generarCodigoMesa, huella } from "../../src/modules/tienda/dominio/codigo";
import { esEnlaceValido, sugerirEnlace } from "../../src/modules/tienda/dominio/enlace";
import { agruparLineas, estadoVisible } from "../../src/modules/tienda/dominio/pedido";
import { normalizarSitio, SITIO_POR_DEFECTO } from "../../src/modules/tienda/dominio/sitio";

/** Cabecera mínima de un .glb: «glTF», versión 2 y longitud total. */
function glb(longitud = 20, version = 2) {
  const archivo = Buffer.alloc(longitud);
  archivo.write("glTF", 0, "ascii");
  archivo.writeUInt32LE(version, 4);
  archivo.writeUInt32LE(longitud, 8);
  return archivo;
}

describe("Tienda · personalización del sitio", () => {
  it("sin datos guardados usa el estilo clásico con todas las secciones", () => {
    expect(normalizarSitio(null)).toEqual(SITIO_POR_DEFECTO);
  });

  it("descarta valores no válidos y conserva los válidos", () => {
    const id = "6f1c2b9e-3a4d-4c5e-8f70-112233445566";
    const sitio = normalizarSitio({
      estilo: "neon",
      portada: "carrusel",
      titular: "   ",
      estrellaId: "no-es-uuid",
      destacados: [id, id, 7, "x"],
      secciones: { carta: false, ver3d: "no" },
    });
    expect(sitio).toEqual({
      estilo: "clasico",
      portada: "bandeja",
      titular: null,
      estrellaId: null,
      destacados: [id],
      secciones: { favoritos: true, carta: false, ver3d: true, galeria: true, comoPedir: true, visitanos: true },
    });
  });
});

describe("Tienda · enlace público", () => {
  it("sugiere el enlace a partir del nombre, sin tildes ni espacios", () => {
    expect(sugerirEnlace("Pastelería Dulce Ayacucho")).toBe("pasteleria-dulce-ayacucho");
    expect(sugerirEnlace("  ¡La Ñusta!  ")).toBe("la-nusta");
  });

  it("rechaza enlaces cortos, con símbolos o reservados por el sistema", () => {
    expect(esEnlaceValido("dulce-ayacucho")).toBe(true);
    expect(esEnlaceValido("ab")).toBe(false);
    expect(esEnlaceValido("dulce_ayacucho")).toBe(false);
    expect(esEnlaceValido("-dulce")).toBe(false);
    expect(esEnlaceValido("ingresar")).toBe(false);
    expect(sugerirEnlace("Caja")).toBe("tienda-caja");
  });
});

describe("Tienda · pedidos", () => {
  it("un pendiente pasado su vencimiento se ve como VENCIDO", () => {
    const ahora = new Date("2026-12-06T15:00:00Z");
    expect(estadoVisible("PENDIENTE", new Date("2026-12-06T14:59:00Z"), ahora)).toBe("VENCIDO");
    expect(estadoVisible("PENDIENTE", new Date("2026-12-06T15:10:00Z"), ahora)).toBe("PENDIENTE");
    expect(estadoVisible("EN_PREPARACION", new Date("2026-12-06T14:00:00Z"), ahora)).toBe("EN_PREPARACION");
  });

  it("junta las líneas repetidas del mismo producto", () => {
    expect(
      agruparLineas([
        { productoId: "a", cantidad: 1 },
        { productoId: "b", cantidad: 2 },
        { productoId: "a", cantidad: 3 },
      ]),
    ).toEqual([
      { productoId: "a", cantidad: 4 },
      { productoId: "b", cantidad: 2 },
    ]);
  });

  it("los códigos de mesa son aleatorios y legibles; el token se guarda como huella", () => {
    const codigos = new Set(Array.from({ length: 50 }, generarCodigoMesa));
    expect(codigos.size).toBe(50);
    for (const codigo of codigos) expect(codigo).toMatch(/^[2-9A-HJKMNP-Z]{10}$/);
    expect(huella("abc")).toHaveLength(64);
  });
});

describe("Catálogo · modelo 3D", () => {
  it("acepta un glTF binario 2.0 y rechaza lo demás", () => {
    expect(validarModelo3d(glb())).toBe("model/gltf-binary");
    expect(() => validarModelo3d(glb(20, 1))).toThrow("glb");
    expect(() => validarModelo3d(Buffer.from("no es un modelo 3d"))).toThrow("glb");
    const mal = glb();
    mal.writeUInt32LE(999, 8);
    expect(() => validarModelo3d(mal)).toThrow("glb");
  });
});
