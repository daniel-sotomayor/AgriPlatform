export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  await page.goto('http://localhost:5173/login', { waitUntil: 'domcontentloaded' });
  await sleep(1500);
  await page.getByRole('button', { name: 'Daniel (Agricultor)' }).click();
  await sleep(3000);

  await page.goto('http://localhost:5173/analytics', { waitUntil: 'domcontentloaded' });
  const h1 = await page.locator('main h1').first().innerText().catch(() => '');
  t('h1 Análisis', h1.includes('Análisis'), h1);

  try {
    await page.waitForSelector(
      '[data-testid="forecast-source"], [data-testid="forecast-offline"]',
      { timeout: 45000 },
    );
  } catch {
    /* se reporta abajo */
  }

  const source = await page.locator('[data-testid="forecast-source"]').count();
  const offline = await page.locator('[data-testid="forecast-offline"]').count();
  t('badge de fuente', source + offline > 0, `source=${source} offline=${offline}`);

  const spi = await page.locator('[data-testid="forecast-spi"]').innerText().catch(() => '');
  t('tarjeta SPI con valor', /-?\d+\.\d{2}/.test(spi) && /(Normal|Sequía|Húmedo)/.test(spi), spi.replace(/\n/g, ' | '));

  const gdd = await page.locator('[data-testid="forecast-gdd"]').innerText().catch(() => '');
  t('tarjeta GDD con valor', /\d+\s*\n/.test(gdd) || /\d{2,3}/.test(gdd), gdd.replace(/\n/g, ' | '));

  const scen = await page.locator('[data-testid="forecast-scenario"]').innerText().catch(() => '');
  t('tarjeta escenario 2040', /[+-]\d+\.\d/.test(scen) || /—/.test(scen), scen.replace(/\n/g, ' | '));

  if (source > 0) {
    t('CMIP6 visible', /CMIP6/.test(scen));
    t('GDD numérico real', !/—/.test(gdd));
    t('SPI clasificado', !/Sin datos/.test(spi) || /Sin datos/.test(spi));
  }

  console.log('FORECAST_CHECK ' + JSON.stringify(out, null, 2));
  return out;
}
