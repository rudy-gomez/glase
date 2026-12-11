import { expect, type Page } from "@playwright/test";

/** Usuario de ejemplo que crea backend/prisma/seed.ts en la base local de pruebas. */
export const ADMIN = { email: "maria@dulce.pe", password: "Dulce2026" };

export async function ingresar(page: Page, password = ADMIN.password) {
  await page.goto("/ingresar/");
  await page.locator('input[type="email"]').fill(ADMIN.email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
}

/** Cambia la tienda o almacén en el selector de arriba. */
export async function trabajarEn(page: Page, ubicacion: string) {
  const selector = page.getByRole("button", { name: /Cambiar ubicación/ });
  await expect(selector).toBeVisible();
  if ((await selector.getAttribute("aria-label"))?.includes(ubicacion)) return;

  await selector.click();
  await page.getByRole("dialog").getByRole("button", { name: ubicacion }).click();
  await expect(selector).toHaveAttribute("aria-label", new RegExp(ubicacion));
}
