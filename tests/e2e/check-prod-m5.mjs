export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const base = 'https://agriplatform-web.onrender.com';
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));

  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  await page.getByRole('button', { name: 'Daniel (Agricultor)' }).click().catch(() => {});
  await sleep(5000);

  await page.goto(base + '/territorial', { waitUntil: 'domcontentloaded' });
  await sleep(3000);

  const ids = [
    'cap-future-card',
    'flood-card',
    'degradation-card',
    'runoff-mod-card',
    'niche-card',
    'future-flow-card',
  ];
  const present = [];
  for (const id of ids) {
    if (await page.locator(`[data-testid="${id}"]`).count()) present.push(id);
  }
  t('6 tarjetas modulo 5 (5.1-5.6)', present.length === 6, `${present.length}/6: ${present.join(',')}`);

  let loaded = 0;
  let nodef = 0;
  for (let i = 0; i < 70; i++) {
    await sleep(3000);
    loaded = 0;
    nodef = 0;
    for (const id of ids) {
      const card = page.locator(`[data-testid="${id}"]`);
      if (!(await card.count())) continue;
      const txt = (await card.innerText().catch(() => '')).slice(0, 200);
      if (/Calculando con datos reales/.test(txt)) continue;
      if (await page.locator(`[data-testid="${id}-nodef"]`).count()) nodef++;
      else loaded++;
    }
    if (loaded + nodef === 6) break;
  }
  t('tarjetas modulo 5 con datos reales', loaded >= 4, `datos=${loaded} nodef=${nodef}`);
  const srcBadge = await page.locator('[data-testid="m5-source"]').count();
  t('badge fuente "Datos reales" (m5)', srcBadge > 0, `badge=${srcBadge}`);

  await page.goto(base + '/analytics', { waitUntil: 'domcontentloaded' });
  await sleep(3000);
  const mc = await page.locator('[data-testid="monthly-card"]').count();
  t('tarjeta pronostico mensual (3.1/3.2)', mc > 0, `monthly-card=${mc}`);

  let monthlyState = 'loading';
  for (let i = 0; i < 60; i++) {
    await sleep(3000);
    if (await page.locator('[data-testid="monthly-source"]').count()) {
      monthlyState = 'real';
      break;
    }
    if (await page.locator('[data-testid="monthly-offline"]').count()) {
      monthlyState = 'offline';
      break;
    }
  }
  t('serie mensual resuelta (no trabada)', monthlyState !== 'loading', `estado=${monthlyState}`);
  const charts = await page.locator('[data-testid="monthly-card"] svg.recharts-surface').count();
  t('2 graficas mensuales renderizadas', charts >= 2, `svgs=${charts}`);

  t('sin pageerror', errors.length === 0, errors.join(' | '));

  console.log('PROD_M5 ' + JSON.stringify(out, null, 2));
  return out;
}
