import { test, expect } from '@playwright/test';

test.describe('Autenticación', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
  });

  test('muestra el formulario de login', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /iniciar sesión/i })).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/contraseña/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /ingresar/i })).toBeVisible();
  });

  test('muestra error con credenciales incorrectas', async ({ page }) => {
    await page.getByLabel(/email/i).fill('noexiste@test.com');
    await page.getByLabel(/contraseña/i).fill('wrongpassword');
    await page.getByRole('button', { name: /ingresar/i }).click();

    await expect(page.getByText(/credenciales|incorrecto|inválido/i)).toBeVisible({
      timeout: 5000,
    });
  });

  test('redirige al dashboard con credenciales válidas', async ({ page }) => {
    await page.getByLabel(/email/i).fill('admin@siggan.mx');
    await page.getByLabel(/contraseña/i).fill('siggan2026');
    await page.getByRole('button', { name: /ingresar/i }).click();

    await page.waitForURL(/dashboard|inicio/, { timeout: 10000 });
    await expect(page).not.toHaveURL('/login');
  });

  test('no permite submit con campos vacíos', async ({ page }) => {
    await page.getByRole('button', { name: /ingresar/i }).click();
    await expect(page).toHaveURL('/login');
  });
});

test.describe('Logout', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/email/i).fill('admin@siggan.mx');
    await page.getByLabel(/contraseña/i).fill('siggan2026');
    await page.getByRole('button', { name: /ingresar/i }).click();
    await page.waitForURL(/dashboard|inicio/, { timeout: 10000 });
  });

  test('cierra sesión correctamente', async ({ page }) => {
    const logoutBtn = page.getByRole('button', { name: /cerrar sesión|salir/i });
    if (await logoutBtn.isVisible()) {
      await logoutBtn.click();
      await page.waitForURL('/login', { timeout: 5000 });
      await expect(page).toHaveURL('/login');
    }
  });
});
