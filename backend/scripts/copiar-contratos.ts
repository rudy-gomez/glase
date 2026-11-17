/**
 * Copia los contratos de specs/<modulo>/contracts/openapi.yaml a openapi/modulos/.
 * Así la especificación es la única fuente y la imagen Docker no depende de specs/.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const specs = resolve(__dirname, "../../specs");
const destino = resolve(__dirname, "../openapi/modulos");

if (!existsSync(specs)) {
  console.log("No se encontró specs/; se usan los contratos ya copiados.");
  process.exit(0);
}

mkdirSync(destino, { recursive: true });

for (const modulo of readdirSync(specs)) {
  const contrato = join(specs, modulo, "contracts", "openapi.yaml");

  if (existsSync(contrato)) {
    copyFileSync(contrato, join(destino, `${modulo}.yaml`));
    console.log(`Contrato copiado: ${modulo}`);
  }
}
