/**
 * Levanta la API para las pruebas End to End con su propia base de datos (glase_e2e).
 * Crea la base, aplica las migraciones y carga los datos de ejemplo: cada corrida empieza igual.
 * Solo acepta una base local, para no tocar nunca los datos de producción.
 */
import "dotenv/config";
import { execSync } from "node:child_process";

const url = new URL(
  process.env.E2E_DATABASE_URL ??
    process.env.TEST_DATABASE_URL ??
    "postgresql://glase:glase_local@localhost:5434/x",
);
url.pathname = "/glase_e2e";

if (!["localhost", "127.0.0.1"].includes(url.hostname)) {
  throw new Error("Las pruebas End to End solo se ejecutan sobre una base de datos local.");
}

Object.assign(process.env, {
  DATABASE_URL: url.toString(),
  PORT: "4100",
  NODE_ENV: "test",
  CORS_ORIGINS: "http://localhost:3100",
  IMAGENES_DRIVER: "local",
  REDIS_URL: "",
});

execSync("npx prisma migrate deploy", { stdio: "inherit", env: process.env });
execSync("npx tsx prisma/seed.ts", { stdio: "inherit", env: process.env });

void import("../src/server");
