import { loginQuick } from './_creds.mjs';

export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const BASE = 'https://agriplatform-web.onrender.com';

  await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded' });
  await sleep(2000);
  const h1 = await page.locator('main h1, h1').first().innerText().catch(() => '');
  t('login renderiza en prod', h1.length > 0, h1.slice(0, 60));

  await loginQuick(page, sleep);
  await sleep(5000);

  await page.goto(BASE + '/analytics', { waitUntil: 'domcontentloaded' });
  // el pronóstico (SCIP-003) tarda más que las estadísticas: esperarlo explícitamente
  try {
    await page.waitForSelector(
      '[data-testid="forecast-source"], [data-testid="forecast-offline"]',
      { timeout: 90000 },
    );
  } catch {
    /* se reporta abajo */
  }
  try {
    await page.waitForSelector(
      '[data-testid="stats-source"], [data-testid="stats-offline"]',
      { timeout: 60000 },
    );
  } catch {
    /* se reporta abajo */
  }

  const fs = await page.locator('[data-testid="forecast-source"]').count();
  const fo = await page.locator('[data-testid="forecast-offline"]').count();
  t('badge pronóstico (SCIP-003)', fs + fo > 0, `source=${fs} offline=${fo}`);

  const ss = await page.locator('[data-testid="stats-source"]').count();
  const so = await page.locator('[data-testid="stats-offline"]').count();
  t('badge estadísticas (DINT-005)', ss + so > 0, `source=${ss} offline=${so}`);

  const spi = await page.locator('[data-testid="forecast-spi"]').innerText().catch(() => '');
  t('tarjeta SPI con valor', /-?\d+\.\d{2}/.test(spi), spi.replace(/\n/g, ' | ').slice(0, 80));

  const stats = await page.locator('[data-testid="stats-card"]').innerText().catch(() => '');
  t('Colombia kg/ha en prod', /Colombia/.test(stats) && /\d{3,}/.test(stats.replace(/,/g, '')),
    (stats.match(/Colombia[^\n]*/) || [''])[0]);

  // detalle de parcela → erosión
  await page.goto(BASE + '/parcels', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  const link = page.locator('a[href^="/parcels/"]').first();
  if ((await link.count()) > 0) {
    await link.click();
    await sleep(2500);
    try {
      await page.waitForSelector('[data-testid="erosion-card"], [data-testid="erosion-offline"]', {
        timeout: 60000,
      });
    } catch {
      /* abajo */
    }
    const ec = await page.locator('[data-testid="erosion-card"]').count();
    const eo = await page.locator('[data-testid="erosion-offline"]').count();
    t('tarjeta erosión (SCIP-002)', ec + eo > 0, `card=${ec} offline=${eo}`);
    if (ec > 0) {
      const txt = await page.locator('[data-testid="erosion-card"]').innerText();
      t('RUSLE con valor y clasificación', /t\/ha\/año/.test(txt) && /(Leve|Moderada|Severa|Extrema)/.test(txt),
        txt.replace(/\n/g, ' | ').slice(0, 120));
    }
  } else {
    t('parcela visible', false, 'sin enlaces');
  }

  console.log('PROD_SMOKE ' + JSON.stringify(out, null, 2));
  return out;
}
