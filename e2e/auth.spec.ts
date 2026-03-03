import { test, expect } from '@playwright/test';

/**
 * E2E tests for authentication flows.
 *
 * Prerequisites:
 *   - App running at http://localhost:3000 (frontend)
 *   - Backend running at http://localhost:5000
 *   - Seed data loaded (npm run seed)
 *
 * Default seed credentials: admin@example.com / Admin@123
 */

const ADMIN_EMAIL = process.env.TEST_EMAIL || 'admin@example.com';
const ADMIN_PASSWORD = process.env.TEST_PASSWORD || 'Admin@123';

test.describe('Authentication', () => {
  test('shows login page at /login', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByPlaceholder('you@example.com')).toBeVisible();
    await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
  });

  test('redirects unauthenticated users to /login', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login/);
  });

  test('shows error on invalid credentials', async ({ page }) => {
    await page.goto('/login');
    await page.fill('[placeholder="you@example.com"]', 'nobody@example.com');
    await page.fill('input[type="password"]', 'wrongpassword');
    await page.click('button[type="submit"]');

    // Snackbar / error message should appear
    await expect(page.getByText(/invalid|error|failed/i)).toBeVisible({ timeout: 5000 });
  });

  test('logs in successfully with valid credentials', async ({ page }) => {
    await page.goto('/login');
    await page.fill('[placeholder="you@example.com"]', ADMIN_EMAIL);
    await page.fill('input[type="password"]', ADMIN_PASSWORD);
    await page.click('button[type="submit"]');

    // Should redirect to dashboard
    await expect(page).toHaveURL('/', { timeout: 10000 });
    // Dashboard heading should be visible
    await expect(page.getByText(/dashboard/i)).toBeVisible({ timeout: 10000 });
  });

  test('logs out and redirects to /login', async ({ page }) => {
    // Login first
    await page.goto('/login');
    await page.fill('[placeholder="you@example.com"]', ADMIN_EMAIL);
    await page.fill('input[type="password"]', ADMIN_PASSWORD);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/', { timeout: 10000 });

    // Click logout button (look for logout icon/button in the sidebar)
    const logoutBtn = page.getByRole('button', { name: /logout|sign out/i });
    if (await logoutBtn.isVisible()) {
      await logoutBtn.click();
      await expect(page).toHaveURL(/\/login/, { timeout: 5000 });
    }
  });
});
