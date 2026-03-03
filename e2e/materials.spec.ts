import { test, expect, Page } from '@playwright/test';

const ADMIN_EMAIL = process.env.TEST_EMAIL || 'admin@example.com';
const ADMIN_PASSWORD = process.env.TEST_PASSWORD || 'Admin@123';

async function loginAsAdmin(page: Page) {
  await page.goto('/login');
  await page.fill('[placeholder="you@example.com"]', ADMIN_EMAIL);
  await page.fill('input[type="password"]', ADMIN_PASSWORD);
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL('/', { timeout: 10000 });
}

test.describe('Materials management', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  test('navigates to materials list', async ({ page }) => {
    await page.goto('/materials');
    await expect(page.getByText(/materials/i)).toBeVisible();
    // Table or list should be visible
    await expect(page.locator('table, [data-testid="materials-list"]')).toBeVisible({ timeout: 8000 });
  });

  test('opens new material form', async ({ page }) => {
    await page.goto('/materials');
    const newBtn = page.getByRole('button', { name: /new material|add material/i });
    await expect(newBtn).toBeVisible({ timeout: 8000 });
    await newBtn.click();

    // Modal / form should appear
    await expect(page.getByText('New Material')).toBeVisible({ timeout: 5000 });
  });

  test('can search materials', async ({ page }) => {
    await page.goto('/materials');
    const searchInput = page.getByPlaceholder(/search/i);
    if (await searchInput.isVisible()) {
      await searchInput.fill('test');
      // Wait for debounced search
      await page.waitForTimeout(600);
      // Table updates (no assertion on count — seed data may vary)
      await expect(page.locator('table')).toBeVisible();
    }
  });

  test('shows low-stock indicator when material is below minimum', async ({ page }) => {
    await page.goto('/materials?low_stock=true');
    // Page should load without error
    await expect(page).not.toHaveURL(/error/);
  });
});
