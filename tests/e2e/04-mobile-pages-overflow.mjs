const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function run(page, ui) {
  const results = [];
  const t = (name, ok, info = '') => results.push({ name, ok: Boolean(ok), info: String(info).slice(0, 200) });
  const overflow = async (label) => {
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    const iw = await page.evaluate(() => window.innerWidth);
    t(`SIN OVERFLOW: ${label}`, sw <= iw + 1, `scrollWidth=${sw} innerWidth=${iw}`);
  };

  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('http://localhost:5173/register', { waitUntil: 'domcontentloaded' });
    await sleep(1500);
    t('PÁGINA /register', (await page.locator('body').innerText()).includes('Crear Cuenta') || (await page.locator('body').innerText()).includes('Registro'));
    await overflow('/register');

    await page.goto('http://localhost:5173/login', { waitUntil: 'domcontentloaded' });
    await sleep(1200);
    const cookieBtn = page.locator('[data-testid="cookie-accept"]');
    if (await cookieBtn.isVisible().catch(() => false)) await cookieBtn.click().catch(() => {});
    await page.fill('input[type="email"]', 'daniel@agriplatform.com');
    await page.fill('input[type="password"]', 'Daniel.123');
    await page.click('button:has-text("Iniciar Sesión")');
    await page.waitForURL('**/dashboard', { timeout: 15000 }).catch(() => {});
    await sleep(3000);

    for (const [path, marker] of [
      ['/profile', 'Mi Perfil'],
      ['/settings', 'Configuración'],
      ['/parcels', 'Mis Parcelas'],
      ['/territorial', 'Planificación Territorial'],
      ['/news', 'Noticias'],
      ['/help', 'Ayuda'],
    ]) {
      await page.goto(`http://localhost:5173${path}`, { waitUntil: 'domcontentloaded' });
      await sleep(2200);
      if (marker) {
        const txt = await page.locator('main, body').first().innerText().catch(() => '');
        t(`PÁGINA ${path}`, txt.includes(marker), txt.slice(0, 50));
      }
      await overflow(path);
    }
  } catch (e) {
    results.push({ name: 'MOBILE ROUND2 ERROR', ok: false, info: String(e).slice(0, 300) });
  }

  const passed = results.filter((r) => r.ok).length;
  return { summary: `${passed}/${results.length} passed`, results };
}
