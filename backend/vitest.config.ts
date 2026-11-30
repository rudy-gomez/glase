import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["tests/setup.ts"],
    // Las pruebas de API comparten una base de datos: se ejecutan en serie.
    fileParallelism: false,
    testTimeout: 20000,
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      // Fuera del cálculo: archivos solo de tipos (puertos e interfaces, sin código ejecutable)
      // y el arranque del proceso (se verifica en el despliegue con /health).
      exclude: [
        "src/modules/*/aplicacion/puertos.ts",
        "src/shared/dominio/actor.ts",
        "src/shared/transacciones/unidad-de-trabajo.ts",
        "src/**/*.d.ts",
        "src/server.ts",
        "src/shared/prisma.ts",
      ],
      reporter: ["text-summary", "html"],
      // CI falla si la cobertura baja de este mínimo.
      thresholds: { lines: 90, statements: 90 },
    },
  },
});
