export default async function run(page, ui) {
  const out = {};

  // Login
  await page.getByText('Bienvenido de nuevo').waitFor({ timeout: 15000 });
  await page.locator('input[autocomplete="username"]').fill('admin');
  await page.locator('input[autocomplete="current-password"]').fill('Admin123!');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await page.waitForURL('**/app**', { timeout: 20000 });

  // Dashboard: tiles + sidebar con iconos SVG, sin emojis
  await page.locator('.k-card').first().waitFor({ timeout: 20000 });
  out.kpis = await page.locator('.k-card').count();
  out.kpiSvgs = await page.locator('.k-tile svg').count();
  out.sbIcons = await page.locator('.sb-link svg').count();
  out.sbEmojis = await page.evaluate(() => {
    const aside = document.querySelector('aside');
    return aside ? (aside.innerText.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu) || []).length : -1;
  });

  // Personas: formulario con selector V/J/R
  await page.locator('.sb-link', { hasText: 'Personas' }).click();
  await page.waitForURL('**/app/personas**', { timeout: 15000 });
  await page.getByRole('button', { name: '+ Nueva Persona' }).click();
  const form = page.locator('form').filter({ hasText: 'Cédula *' }).first();
  await form.waitFor({ timeout: 10000 });
  out.vjrBtns = await form.locator('button').filter({ hasText: /^V$|^J$|^R$/ }).count();
  const ced = form.locator('input[inputmode="numeric"]').first();
  await ced.fill('abc12345678999');
  out.cedValue = await ced.inputValue();
  await form.locator('button').filter({ hasText: /^J$/ }).click();
  out.hintJ = await form.getByText('Ej: J-12232423-1').count();
  out.cedJ = await ced.inputValue();

  // Cerrar modal antes de navegar
  await form.locator('button', { hasText: 'Cancelar' }).click();
  await page.waitForTimeout(500);

  // Mapa satelital
  await page.locator('.sb-link', { hasText: 'Mapa' }).click();
  await page.waitForURL('**/app/mapa**', { timeout: 15000 });
  await page.waitForSelector('.maplibregl-canvas', { timeout: 20000 });
  await page.waitForTimeout(5000);
  out.mapCanvas = await page.locator('.maplibregl-canvas').count();
  out.esriTiles = await page.evaluate(
    () => performance.getEntriesByType('resource').filter((r) => r.name.includes('arcgisonline')).length
  );
  out.demotiles = await page.evaluate(
    () => performance.getEntriesByType('resource').filter((r) => r.name.includes('demotiles')).length
  );
  return out;
}
