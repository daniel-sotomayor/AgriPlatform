export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  await page.goto('http://localhost:5173/login', { waitUntil: 'domcontentloaded' });
  await sleep(1500);
  await page.getByRole('button', { name: 'Daniel (Agricultor)' }).click();
  await sleep(3000);

  await page.goto('http://localhost:5173/territorial', { waitUntil: 'domcontentloaded' });
  const h1 = await page.locator('main h1').first().innerText().catch(() => '');
  t('h1 Planificación Territorial', h1.includes('Planificación Territorial'), h1);

  try {
    await page.waitForSelector(
      '[data-testid="planning-source"], [data-testid="planning-offline"], [data-testid="planning-empty"]',
      { timeout: 30000 },
    );
  } catch {
    /* se reporta abajo */
  }

  const source = await page.locator('[data-testid="planning-source"]').count();
  const offline = await page.locator('[data-testid="planning-offline"]').count();
  const empty = await page.locator('[data-testid="planning-empty"]').count();
  const loading = await page.locator('[data-testid="planning-loading"]').count();
  t('badge de fuente', source + offline + empty > 0, `source=${source} offline=${offline} empty=${empty} loading=${loading}`);

  const txt = await page.locator('main').innerText().catch(() => '');
  t('zonas evaluadas (parcelas reales)', /Parcela/.test(txt) && /(Excelente|Buena|Moderada|Limitada|No apta)/.test(txt),
    (txt.match(/Parcela[^\n]*/) || [''])[0]);

  if (source > 0) {
    // detalle de la primera zona + radar
    const firstCard = page.locator('main button.w-full').first();
    if ((await firstCard.count()) > 0) {
      await firstCard.click();
      await sleep(800);
      const det = await page.locator('main').innerText().catch(() => '');
      t('detalle + recomendación', /Recomendación/.test(det) && /Cultivos Sugeridos/.test(det));
      t('criterios numéricos', /\/100/.test(det));
    }
    // slider: mover peso de agua y ver si recalcula
    const slider = page.locator('input[type="range"]').first();
    if ((await slider.count()) > 0) {
      const before = txt;
      await slider.fill('5');
      await sleep(500);
      const after = await page.locator('main').innerText().catch(() => '');
      t('slider recalcula puntuaciones', after !== before || /5%/.test(after));
    }
  }

  console.log('PLANNING_CHECK ' + JSON.stringify(out, null, 2));
  return out;
}
