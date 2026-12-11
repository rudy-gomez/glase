import { expect, test } from "@playwright/test";
import { ingresar } from "./ayudas";

test.describe("Ingreso al sistema", () => {
  test("rechaza una contraseña incorrecta", async ({ page }) => {
    await ingresar(page, "Equivocada1");

    await expect(page.getByText(/incorrect/i)).toBeVisible();
    await expect(page).toHaveURL(/ingresar/);
  });

  test("el administrador ingresa y ve su negocio", async ({ page }) => {
    await ingresar(page);

    await expect(page).toHaveURL(/inicio/);
    await expect(page.getByText("Pastelería Dulce Ayacucho").first()).toBeVisible();
  });
});
