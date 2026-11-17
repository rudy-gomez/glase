import "dotenv/config";

// Las pruebas usan su propia base de datos para no tocar los datos de desarrollo.
process.env.NODE_ENV = "test";
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://sweetly:sweetly_local@localhost:5434/sweetly_test";
