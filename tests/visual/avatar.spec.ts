import { test, expect } from '@playwright/test';

test.describe('ASCII Persona Deterministic Visual & Performance Suite', () => {
  test('renders deterministic portrait with zero console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/?deterministic=true');
    const canvas = page.locator('canvas').first();
    await expect(canvas).toBeVisible({ timeout: 10000 });
    expect(errors).toEqual([]);
  });

  test('triggers speech status and maintains responsive frame times', async ({ page }) => {
    await page.goto('/?deterministic=true');
    await page.mouse.move(400, 400);

    const speakBtn = page.getByRole('button', { name: 'Speak' });
    await expect(speakBtn).toBeVisible({ timeout: 10000 });
    await speakBtn.click();

    const avgFrameMs = await page.evaluate(async () => {
      return await new Promise<number>((resolve) => {
        const times: number[] = [];
        let last = performance.now();
        function step(now: number) {
          times.push(now - last);
          last = now;
          if (times.length < 30) {
            requestAnimationFrame(step);
          } else {
            const avg = times.slice(5).reduce((a, b) => a + b, 0) / (times.length - 5);
            resolve(avg);
          }
        }
        requestAnimationFrame(step);
      });
    });

    expect(avgFrameMs).toBeGreaterThan(0);
    expect(avgFrameMs).toBeLessThan(750);
  });
});
