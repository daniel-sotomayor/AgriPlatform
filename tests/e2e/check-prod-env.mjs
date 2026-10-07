import { loginQuick } from './_creds.mjs';

export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const BASE = 'https://agriplatform-web.onrender.com';

  await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  await loginQuick(page, sleep);
  await sleep(5000);

  await page.goto(BASE + '/crop-health', { waitUntil: 'domcontentloaded' });
  try {
    await page.waitForSelector('[data-testid="env-section"]', { timeout: 60000 });
  } catch {
    /* abajo */
  }
  // servicios en frío (Render): esperar datos u offline real por tarjeta
  for (const sel of ['sm-source', 'reservoir-source', 'runoff-source']) {
    try {
      await page.waitForSelector(`[data-testid="${sel}"]`, { timeout: 90000 });
    } catch {
      /* queda en offline */
    }
  }
  await sleep(1000);

  const has = async (sel) => (await page.locator(`[data-testid="${sel}"]`).count()) > 0;
  const text = async (sel) => page.locator(`[data-testid="${sel}"]`).innerText().catch(() => '');

  t('sección ambiental visible (prod)', await has('env-section'));
  t('tarjeta 4.2 nutrientes', await has('n-def-card'));
  const nStatus = await text('n-status');
  t('estado N válido', /Deficiencia|Exceso|suficiente/i.test(nStatus), nStatus);

  t('tarjeta 4.4 humedad', await has('sm-card'));
  const smPct = await text('sm-pct');
  const smOffline = await has('sm-offline');
  t('humedad real en prod', (/^\d+(\.\d+)?$/.test(smPct) && (await has('sm-source'))) || smOffline, `pct=${smPct} offline=${smOffline}`);

  t('tarjeta 4.5 embalses', await has('reservoir-card'));
  const trend = await text('reservoir-trend');
  const resOff = await has('reservoir-offline');
  t('tendencia real en prod', /Subiendo|Estable|Bajando/.test(trend) || resOff, `trend=${trend}`);

  t('tarjeta 4.6 escurrimiento', await has('runoff-card'));
  const rmax = await text('runoff-max');
  const rclass = await text('runoff-class');
  const rOff = await has('runoff-offline');
  t('escurrimiento real en prod', (/^\d+(\.\d+)?$/.test(rmax) && /Clase:/.test(rclass)) || rOff, `max=${rmax} ${rclass}`);

  console.log('PROD_ENV ' + JSON.stringify(out, null, 2));
  return out;
}
