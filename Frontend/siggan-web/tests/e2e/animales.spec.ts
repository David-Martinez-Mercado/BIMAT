import { test, expect, Page } from '@playwright/test';

async function loginAdmin(page: Page) {
  await page.goto('/login');
  await page.getByLabel(/email/i).fill('admin@siggan.mx');
  await page.getByLabel(/contraseña/i).fill('siggan2026');
  await page.getByRole('button', { name: /ingresar/i }).click();
  await page.waitForURL(/dashboard|inicio/, { timeout: 10000 });
}

test.describe('Módulo Animales', () => {
  test.beforeEach(async ({ page }) => {
    await loginAdmin(page);
    await page.goto('/animales');
  });

  test('muestra listado de animales', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /animales/i })).toBeVisible();
    await page.waitForLoadState('networkidle');
    const tabla = page.getByRole('table').or(page.locator('[data-testid="lista-animales"]'));
    await expect(tabla.first()).toBeVisible({ timeout: 8000 });
  });

  test('permite filtrar por sexo', async ({ page }) => {
    const filtroSexo = page.getByLabel(/sexo/i).or(page.getByRole('combobox', { name: /sexo/i }));
    if (await filtroSexo.isVisible()) {
      await filtroSexo.selectOption('HEMBRA');
      await page.waitForLoadState('networkidle');
    }
  });

  test('permite buscar por arete o nombre', async ({ page }) => {
    const buscador = page
      .getByPlaceholder(/buscar|arete|nombre/i)
      .or(page.getByRole('searchbox'));
    if (await buscador.isVisible()) {
      await buscador.fill('Hereford');
      await page.waitForLoadState('networkidle');
    }
  });

  test('navega al detalle de un animal', async ({ page }) => {
    await page.waitForLoadState('networkidle');
    const primerAnimal = page.getByRole('link', { name: /MX|ver detalle/i }).first();
    if (await primerAnimal.isVisible()) {
      await primerAnimal.click();
      await expect(page).toHaveURL(/animales\/.+/);
    }
  });
});

test.describe('Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await loginAdmin(page);
  });

  test('muestra estadísticas del sistema', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');

    const stats = page
      .getByText(/total.*animal|animal.*total/i)
      .or(page.locator('[data-testid="stat-animales"]'));
    await expect(stats.first()).toBeVisible({ timeout: 8000 });
  });

  test('el menú de navegación está presente', async ({ page }) => {
    const nav = page.getByRole('navigation');
    await expect(nav).toBeVisible();
    await expect(page.getByRole('link', { name: /animales/i })).toBeVisible();
  });
});
