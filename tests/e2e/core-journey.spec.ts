import { expect, test } from '@playwright/test';
import { expectAccessible, expectHouseTypeface } from './a11y';

test('the home page loads and its health check is OK', async ({ page, request }) => {
  await page.goto('/');
  await expectHouseTypeface(page);
  await expectAccessible(page, 'home');
  await expect(page.getByRole('heading', { name: 'skill-label' })).toBeVisible();
  await page.getByRole('link', { name: 'Open health check' }).click();
  await expect(page).toHaveURL(/\/api\/health$/);
  const response = await request.get('/api/health');
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ status: 'ok', commit: expect.stringMatching(/\S/) });
});
