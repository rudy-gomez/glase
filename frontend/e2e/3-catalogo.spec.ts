import { expect, test } from "@playwright/test";
import { ingresar, trabajarEn } from "./ayudas";

test("cada tienda muestra solo su propio catálogo", async ({ page }) => {
  await ingresar(page);
  await expect(page).toHaveURL(/inicio/);

  await trabajarEn(page, "Tienda Centro");
  await page.getByRole("link", { name: "Catálogo" }).click();
  // La página tiene una lista para celular y una tabla para PC: se revisa la que está a la vista.
  await expect(page.getByText("Gaseosa 500 ml").filter({ visible: true }).first()).toBeVisible();

  await trabajarEn(page, "Tienda San Juan Bautista");
  await expect(page.getByText("Tu catálogo está vacío")).toBeVisible();
  await expect(page.getByText("Gaseosa 500 ml")).toHaveCount(0);
});
