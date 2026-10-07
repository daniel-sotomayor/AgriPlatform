import { loginQuick } from './_creds.mjs';

export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const BASE = 'https://agriplatform-web.onrender.com';

  await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded' });
  await sleep(2000);
  await loginQuick(page, sleep);
  await sleep(5000);

  await page.goto(BASE + '/analytics', { waitUntil: 'domcontentloaded' });
  let state = 'timeout';
  try {
    await page.waitForSelector('[data-testid="forecast-source"], [data-testid="forecast-offline"]', {
      timeout: 240000,
    });
    state = 'ok';
  } catch {
    /* abajo */
  }
  const fs = await page.locator('[data-testid="forecast-source"]').count();
  const fo = await page.locator('[data-testid="forecast-offline"]').count();
  t('badge pronóstico resuelto', fs + fo > 0, `estado=${state} source=${fs} offline=${fo}`);

  const spi = await page.locator('[data-testid="forecast-spi"]').innerText().catch(() => '');
  t('SPI con valor numérico', /-?\d+\.\d{2}/.test(spi), spi.replace(/\n/g, ' | ').slice(0, 90));
  const gdd = await page.locator('[data-testid="forecast-gdd"]').innerText().catch(() => '');
  t('GDD con valor', /\d/.test(gdd) && !/—/.test(gdd.split('\n')[1] || ''), gdd.replace(/\n/g, ' | ').slice(0, 90));
  const scen = await page.locator('[data-testid="forecast-scenario"]').innerText().catch(() => '');
  t('escenario 2040', /[+-]\d+\.\d/.test(scen), scen.replace(/\n/g, ' | ').slice(0, 90));

  console.log('PROD_FORECAST ' + JSON.stringify(out, null, 2));
  return out;
}
