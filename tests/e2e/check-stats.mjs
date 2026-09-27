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
    await page.waitForSelector('[data-testid="stats-source"], [data-testid="stats-offline"]', {
      timeout: 30000,
    });
  } catch {
    /* se reporta abajo */
  }

  const card = await page.locator('[data-testid="stats-card"]').count();
  t('tarjeta de estadísticas', card > 0, `card=${card}`);

  const source = await page.locator('[data-testid="stats-source"]').count();
  const offline = await page.locator('[data-testid="stats-offline"]').count();
  t('badge de fuente', source + offline > 0, `source=${source} offline=${offline}`);

  const txt = await page.locator('[data-testid="stats-card"]').innerText().catch(() => '');
  t('Colombia con valor kg/ha', /Colombia/.test(txt) && /kg\/ha/.test(txt),
    (txt.match(/Colombia[^\n]*/) || [''])[0]);
  t('Venezuela presente', /Venezuela/.test(txt), (txt.match(/Venezuela[^\n]*/) || [''])[0]);
  if (source > 0) {
    t('valores numéricos reales', /\d{3,}/.test(txt.replace(/,/g, '')));
    t('tendencia visible', /%\/año/.test(txt));
    t('anomalía z visible', /z=/.test(txt));
  }

  console.log('STATS_CHECK ' + JSON.stringify(out, null, 2));
  return out;
}
