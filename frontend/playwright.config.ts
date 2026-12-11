import { defineConfig } from "@playwright/test";

const enCI = Boolean(process.env.CI);

/**
 * Pruebas End to End: un navegador real usa Glasé como una persona.
 *
 *   npm run test:e2e            ejecuta las pruebas (se ve el navegador)
 *   npm run test:e2e:reporte    abre el reporte HTML
 *
 * Levanta su propia API (puerto 4100) e interfaz (puerto 3100) con una base local aparte.
 */
export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  // Comparten una base de datos: se ejecutan una por una.
  workers: 1,
  fullyParallel: false,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  reporter: [["list"], ["html", { outputFolder: "../docs/evidencias/e2e", open: "never" }]],
  use: {
    baseURL: "http://localhost:3100",
    channel: "chrome",
    headless: enCI,
    viewport: { width: 1366, height: 820 },
    locale: "es-PE",
    timezoneId: "America/Lima",
    screenshot: "on",
    // Más lento en la PC para poder seguir cada paso con la vista.
    launchOptions: { slowMo: enCI ? 0 : 500 },
  },
  webServer: [
    {
      command: "npm run e2e:servidor",
      cwd: "../backend",
      url: "http://localhost:4100/health",
      timeout: 120_000,
    },
    {
      // La misma interfaz compilada que se publica, no el modo de desarrollo.
      command: "npm run build && npx serve out -l 3100 --no-clipboard",
      url: "http://localhost:3100/ingresar/",
      timeout: 300_000,
      env: { NEXT_PUBLIC_API_URL: "http://localhost:4100" },
    },
  ],
});
