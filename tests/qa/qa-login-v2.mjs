export default async function run(page, ui) {
  const out = {};
  await page.getByText('Bienvenido de nuevo').waitFor({ timeout: 15000 });
  out.bullet = await page.getByText('Acceso seguro con autenticación y roles').count();
  out.backLink = await page.getByText('Volver al inicio').count();
  out.title = await page.getByText('Bienvenido de nuevo').count();

  await page.locator('input[autocomplete="username"]').fill('admin');
  await page.locator('input[autocomplete="current-password"]').fill('Admin123!');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await page.waitForURL('**/app**', { timeout: 15000 });
  out.url = page.url();
  return out;
}
