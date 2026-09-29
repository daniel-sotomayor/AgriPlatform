export default async function run(page, ui) {
  await page.getByText('Bienvenido de nuevo').waitFor({ timeout: 15000 });
  await page.locator('input[autocomplete="username"]').fill('admin');
  await page.locator('input[autocomplete="current-password"]').fill('Admin123!');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await page.waitForURL('**/app**', { timeout: 20000 });
  await page.locator('.k-card').first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(2500);
  return { ok: true };
}
