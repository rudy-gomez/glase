import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse } from "yaml";

type Documento = Record<string, any>;

const carpeta = resolve(__dirname, "../../../openapi");

/** Une el documento base con el contrato de cada módulo en un solo OpenAPI. */
export function cargarOpenApi(): Documento {
  const base: Documento = parse(readFileSync(join(carpeta, "base.yaml"), "utf8"));
  const modulos = join(carpeta, "modulos");

  if (!existsSync(modulos)) return base;

  base.tags = [];

  for (const archivo of readdirSync(modulos).sort()) {
    const contrato: Documento = parse(readFileSync(join(modulos, archivo), "utf8"));

    base.tags.push(...(contrato.tags ?? []));
    Object.assign(base.paths, contrato.paths);

    for (const [seccion, valores] of Object.entries(contrato.components ?? {})) {
      base.components[seccion] = { ...base.components[seccion], ...(valores as object) };
    }
  }

  return base;
}
