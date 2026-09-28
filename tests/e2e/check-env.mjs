export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  await page.goto('http://localhost:5173/login', { waitUntil: 'domcontentloaded' });
  await sleep(1500);
  await page.getByRole('button', { name: 'Daniel (Agricultor)' }).click();
  await sleep(3000);

  await page.goto('http://localhost:5173/crop-health', { waitUntil: 'domcontentloaded' });
  try {
    await page.waitForSelector('[data-testid="env-section"]', { timeout: 30000 });
  } catch {
    /* abajo */
  }
  // esperar a que terminen las3 consultas (datos u offline real)
  for (const sel of ['sm-source', 'reservoir-source', 'runoff-source']) {
    try {
      await page.waitForSelector(`[data-testid="${sel}"]`, { timeout: 45000 });
    } catch {
      /* la tarjeta quedó en su estado offline */
    }
  }
  await sleep(1000);

  const has = async (sel) => (await page.locator(`[data-testid="${sel}"]`).count()) > 0;
  const text = async (sel) => page.locator(`[data-testid="${sel}"]`).innerText().catch(() => '');

  t('sección ambiental visible', await has('env-section'));

  // 4.2 nutrientes
  const nCard = await has('n-def-card');
  const nStatus = await text('n-status');
  t('tarjeta4.2 nutrientes', nCard);
  t('estado N válido', /Deficiencia|Exceso|suficiente/i.test(nStatus), nStatus);

  // 4.4 humedad superficial
  const smPct = await text('sm-pct');
  const smOffline = await has('sm-offline');
  const smOk = await has('sm-source');
  t('tarjeta4.4 humedad', await has('sm-card'));
  t('valor humedad numérico o offline', (smOk && /^\d+(\.\d+)?$/.test(smPct)) || smOffline, `pct=${smPct} offline=${smOffline}`);

  // 4.5 embalses
  const trend = await text('reservoir-trend');
  const resOk = await has('reservoir-source');
  const resOff = await has('reservoir-offline');
  t('tarjeta4.5 embalses', await has('reservoir-card'));
  t('tendencia válida o offline', /Subiendo|Estable|Bajando/.test(trend) || resOff, `trend=${trend} src=${resOk}`);

  // 4.6 escurrimiento
  const rmax = await text('runoff-max');
  const rclass = await text('runoff-class');
  const rOff = await has('runoff-offline');
  t('tarjeta4.6 escurrimiento', await has('runoff-card'));
  t('escurrimiento numérico o offline', (/^\d+(\.\d+)?$/.test(rmax) && /Clase:/.test(rclass)) || rOff, `max=${rmax} ${rclass}`);

  console.log('ENV_CARDS ' + JSON.stringify(out, null, 2));
  return out;
}
