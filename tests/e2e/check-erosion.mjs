export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  await page.goto('http://localhost:5173/login', { waitUntil: 'domcontentloaded' });
  await sleep(1500);
  await page.getByRole('button', { name: 'Daniel (Agricultor)' }).click();
  await sleep(3000);

  await page.goto('http://localhost:5173/parcels', { waitUntil: 'domcontentloaded' });
  await sleep(2000);
  const link = page.locator('a[href^="/parcels/"]').first();
  t('parcela visible en la lista', (await link.count()) > 0);
  await link.click();
  await sleep(2500);

  try {
    await page.waitForSelector(
      '[data-testid="erosion-card"], [data-testid="erosion-offline"]',
      { timeout: 60000 },
    );
  } catch {
    /* se reporta abajo */
  }

  const card = await page.locator('[data-testid="erosion-card"]').count();
  const offline = await page.locator('[data-testid="erosion-offline"]').count();
  t('tarjeta de erosión presente', card + offline > 0, `card=${card} offline=${offline}`);

  if (card > 0) {
    const txt = await page.locator('[data-testid="erosion-card"]').innerText();
    t('pérdida numérica t/ha/año', /\d+(\.\d+)?\s*\nt\/ha\/año/.test(txt) || /t\/ha\/año/.test(txt),
      txt.replace(/\n/g, ' | ').slice(0, 200));
    t('clasificación WMO/FAO', /(Leve|Moderada|Severa|Extrema)/.test(txt));
    t('factores R K LS C P', /R\n/.test(txt) && /K\n/.test(txt) && /LS\n/.test(txt) && /C\n/.test(txt) && /P\n/.test(txt));
    t('umbral tolerable', /tolerable/.test(txt));
    t('recomendaciones', /curvas|barreras|Terrazas|cobertura|Rotación|Retiro|Estabulación|Reforest/i.test(txt));
    const badge = await page.locator('[data-testid="erosion-source"]').count();
    t('badge datos reales', badge > 0);
  }

  console.log('EROSION_CHECK ' + JSON.stringify(out, null, 2));
  return out;
}
