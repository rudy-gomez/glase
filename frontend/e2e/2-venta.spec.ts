import { expect, test } from "@playwright/test";
import { ingresar, trabajarEn } from "./ayudas";

test("venta completa: abre la caja, vende, cobra y descuenta el stock", async ({ page }) => {
  await test.step("Ingresar y elegir Tienda Centro", async () => {
    await ingresar(page);
    await expect(page).toHaveURL(/inicio/);
    await trabajarEn(page, "Tienda Centro");
  });

  await test.step("Abrir la caja con S/ 100 de fondo", async () => {
    await page.getByRole("link", { name: "Caja" }).click();
    await page.getByLabel("Fondo en efectivo").fill("100");
    await page.getByRole("button", { name: /Abrir Caja 1/ }).click();
    await expect(page.getByLabel("Resumen de la caja abierta")).toBeVisible();
  });

  const producto = page.getByRole("button", { name: /Gaseosa 500 ml/ });
  let disponibles = 0;

  await test.step("Agregar dos gaseosas al carrito", async () => {
    await page.getByRole("link", { name: "Vender" }).click();
    await expect(producto).toBeVisible();
    disponibles = Number((await producto.innerText()).match(/(\d+) disp/)?.[1]);
    expect(disponibles).toBeGreaterThan(2);

    await producto.click();
    await page.getByRole("button", { name: "Agregar uno" }).click();
  });

  await test.step("Cobrar S/ 20 en efectivo y recibir el vuelto", async () => {
    await page.getByRole("button", { name: /^Cobrar/ }).click();
    await page.getByLabel("Importe en efectivo").fill("20");
    await page.getByRole("button", { name: "Confirmar venta" }).click();

    const comprobante = page.getByRole("dialog", { name: "¡Venta registrada!" });
    await expect(comprobante).toContainText("2 × Gaseosa 500 ml");
    await expect(comprobante).toContainText("Vuelto");
    await page.getByRole("button", { name: "Nueva venta" }).click();
  });

  await test.step("El stock bajó en dos unidades", async () => {
    await expect(producto).toContainText(`${disponibles - 2} disp`);
  });

  await test.step("La venta aparece en el historial", async () => {
    await page.getByRole("link", { name: "Ventas" }).click();
    await expect(page.getByLabel("Ver detalle de la venta 1", { exact: true })).toBeVisible();
  });
});
