import { test, expect } from '@playwright/test';

test.describe('ASCII Persona End-to-End & WebGL Verification', () => {
  test('renders WebGL ASCII canvas with zero console errors in deterministic mode', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/?deterministic=true');
    const canvas = page.locator('canvas').first();
    await expect(canvas).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('button', { name: 'Speak' })).toBeVisible({ timeout: 10000 });
    expect(errors).toEqual([]);
  });

  test('toggles Landmarks calibration drawer and persists slider changes across reloads', async ({ page }) => {
    await page.goto('/');
    await page.mouse.move(400, 400);

    const landmarksBtn = page.getByRole('button', { name: /Landmarks:/i });
    await expect(landmarksBtn).toBeVisible({ timeout: 10000 });
    await landmarksBtn.click();
    await expect(landmarksBtn).toHaveText('Landmarks: ON');

    const eyeSpacingSlider = page.locator('input[type="range"]').first();
    await eyeSpacingSlider.fill('0.02');
    await eyeSpacingSlider.dispatchEvent('change');

    await page.reload();
    await page.mouse.move(400, 400);
    await page.getByRole('button', { name: /Landmarks:/i }).click();
    await expect(page.locator('input[type="range"]').first()).toHaveValue('0.02');
  });

  test('switches CRT color themes and triggers speech cleanly', async ({ page }) => {
    await page.goto('/');
    await page.mouse.move(400, 400);

    const themeSelect = page.locator('select').filter({ hasText: 'Theme: Full Color' });
    await expect(themeSelect).toBeVisible({ timeout: 10000 });
    await themeSelect.selectOption('1');

    const input = page.locator('input[type="text"]');
    await input.fill('Automated Playwright speech check.');
    const speakBtn = page.getByRole('button', { name: 'Speak' });
    await speakBtn.click();
    await expect(speakBtn).toBeEnabled();
  });
});
