// @ts-check
import { test, expect } from '@playwright/test';

/**
 * Smoke test del catálogo público.
 * Corre contra `vite preview` (ver webServer en playwright.config.js) y consume
 * el backend desplegado, por lo que valida también la conectividad de API.
 */
test('@smoke home carga y muestra la navegación principal', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle(/OnlyGirls/i);
  await expect(
    page.getByRole('link', { name: 'Tienda', exact: true }).first(),
  ).toBeVisible();
});

test('@smoke tienda lista productos y permite abrir el detalle', async ({ page }) => {
  await page.goto('/products');

  const firstCard = page.getByTestId('product-card').first();
  await expect(firstCard).toBeVisible({ timeout: 15_000 });

  // viewButton solo existe para usuarios logueados; el link de la imagen del
  // producto siempre lleva al detalle.
  await firstCard.getByRole('link').first().click();

  await expect(page).toHaveURL(/\/products\/\d+/);
});

test('@smoke página inexistente muestra el 404 de la SPA', async ({ page }) => {
  await page.goto('/ruta-que-no-existe');

  await expect(page.getByRole('heading', { level: 1 }).first()).toContainText(
    /404|no encontrado/i,
  );
});
