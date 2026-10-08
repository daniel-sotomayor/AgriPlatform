const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function run(page, ui) {
  const results = [];
  const t = (name, ok, info = '') => results.push({ name, ok: Boolean(ok), info: String(info).slice(0, 200) });

  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://localhost:5173/login', { waitUntil: 'domcontentloaded' });
    await sleep(1500);
    await page.fill('input[type="email"]', 'daniel@agriplatform.com');
    await page.fill('input[type="password"]', 'Daniel.123');
    await page.click('button:has-text("Iniciar Sesión")');
    await page.waitForURL('**/dashboard', { timeout: 15000 }).catch(() => {});
    await sleep(4000);

    const aside = page.locator('aside');
    const box = await aside.boundingBox().catch(() => null);
    t('DESKTOP: sidebar visible fijo (x=0)', box !== null && box.x >= -1 && box.x <= 1, `x=${box && Math.round(box.x)} w=${box && Math.round(box.width)}`);
    t('DESKTOP: hamburguesa oculta', !(await page.locator('button[aria-label="Abrir menú"]').isVisible().catch(() => false)));
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    t('DESKTOP: sin overflow', sw <= 1441, `scrollWidth=${sw}`);
    const txt = await page.locator('main').innerText().catch(() => '');
    t('DESKTOP: dashboard render', /Dashboard/.test(txt) && txt.length > 100, txt.slice(0, 60));

    await page.click('aside a:has-text("Mis Parcelas")');
    await sleep(2500);
    t('DESKTOP: navegación lateral funciona', (await page.locator('main').innerText()).includes('Mis Parcelas'));

    const box2 = await aside.boundingBox().catch(() => null);
    t('DESKTOP: sidebar sigue tras navegar', box2 !== null && box2.x <= 1, `x=${box2 && Math.round(box2.x)}`);
  } catch (e) {
    results.push({ name: 'DESKTOP SMOKE ERROR', ok: false, info: String(e).slice(0, 300) });
  }

  const passed = results.filter((r) => r.ok).length;
  return { summary: `${passed}/${results.length} passed`, results };
}
