export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  await page.goto('http://localhost:5173/login', { waitUntil: 'domcontentloaded' });
  await sleep(1500);
  await page.getByRole('button', { name: 'Daniel (Agricultor)' }).click();
  await sleep(3000);

  await page.goto('http://localhost:5173/analytics', { waitUntil: 'domcontentloaded' });
  try {
    await page.waitForSelector('[data-testid="weather-location"]', { timeout: 30000 });
  } catch {
    /* abajo */
  }

  const loc = await page.locator('[data-testid="weather-location"]').innerText().catch(() => '');
  t('ubicación visible', loc.length > 0, loc);
  t('no es Bogotá por defecto (hay parcela)', loc !== 'Bogotá, Colombia', loc);
  t('nombre de parcela Daniel', /Parcela/.test(loc), loc);

  const txt = await page.locator('[data-testid="weather-location"]').locator('xpath=ancestor::div[contains(@class,"card")]').innerText().catch(() => '');
  t('clima con datos numéricos', /mm/.test(txt), txt.replace(/\n/g, ' | ').slice(0, 140));

  console.log('WEATHER_LOC ' + JSON.stringify(out, null, 2));
  return out;
}
