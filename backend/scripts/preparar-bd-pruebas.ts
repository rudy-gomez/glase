/**
 * Aplica las migraciones a la base de pruebas antes de ejecutar las pruebas.
 * Así una base recién creada (nueva PC o contenedor recreado) queda lista sin pasos manuales.
 */
import "dotenv/config";
import { execSync } from "node:child_process";

const url = process.env.TEST_DATABASE_URL;

if (!url) {
  console.log("TEST_DATABASE_URL no está definida; se usa la base configurada en DATABASE_URL.");
  process.exit(0);
}

execSync("npx prisma migrate deploy", {
  stdio: "inherit",
  env: { ...process.env, DATABASE_URL: url },
});
