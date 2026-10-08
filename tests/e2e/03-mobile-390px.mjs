const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function run(page, ui) {
  const results = [];
  const t = (name, ok, info = '') => results.push({ name, ok: Boolean(ok), info: String(info).slice(0, 200) });

  const overflowCheck = async (label) => {
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    const iw = await page.evaluate(() => window.innerWidth);
    t(`SIN SCROLL HORIZONTAL: ${label}`, sw <= iw + 1, `scrollWidth=${sw} innerWidth=${iw}`);
  };

  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('http://localhost:5173/login', { waitUntil: 'domcontentloaded' });
    await sleep(1200);
    const cookieBtn = page.locator('[data-testid="cookie-accept"]');
    if (await cookieBtn.isVisible().catch(() => false)) await cookieBtn.click().catch(() => {});
    t('LOGIN visible en móvil', await page.locator('text=Iniciar Sesión').first().isVisible().catch(() => false));
    await overflowCheck('login');

    // Login
    await page.fill('input[type="email"]', 'daniel@agriplatform.com');
    await page.fill('input[type="password"]', 'Daniel.123');
    await page.click('button:has-text("Iniciar Sesión")');
    await page.waitForURL('**/dashboard', { timeout: 15000 }).catch(() => {});
    await sleep(4000);
    const dashTxt = await page.locator('main').innerText().catch(() => '');
    t('DASHBOARD carga en móvil', /Dashboard/.test(dashTxt) && dashTxt.length > 100, dashTxt.slice(0, 60));
    await overflowCheck('dashboard');

    // Sidebar oculto por defecto
    const aside = page.locator('aside');
    const box0 = await aside.boundingBox().catch(() => null);
    t('SIDEBAR oculto por defecto (off-canvas)', box0 !== null && box0.x < -200, `x=${box0 && Math.round(box0.x)}`);

    // Hamburguesa visible y abre drawer
    const burger = page.locator('button[aria-label="Abrir menú"]');
    t('HAMBURGUESA visible', await burger.isVisible().catch(() => false));
    await burger.click();
    await sleep(500);
    const box1 = await aside.boundingBox().catch(() => null);
    t('SIDEBAR abierto tras hamburguesa', box1 !== null && box1.x >= -1, `x=${box1 && Math.round(box1.x)}`);
    const backdrop = await page.locator('div.fixed.inset-0.z-30').isVisible().catch(() => false);
    t('BACKDROP visible', backdrop);

    // Navegar desde el drawer → cierra
    await page.click('aside a:has-text("Agua y Riego")');
    await sleep(2500);
    const irTxt = await page.locator('main').innerText().catch(() => '');
    t('NAVEGACIÓN desde drawer → Riego', /Agua y Riego/.test(irTxt), irTxt.slice(0, 60));
    const box2 = await aside.boundingBox().catch(() => null);
    t('SIDEBAR se cierra al navegar', box2 !== null && box2.x < -200, `x=${box2 && Math.round(box2.x)}`);
    await overflowCheck('irrigation');

    // Tabs de riego accesibles
    await page.getByRole('button', { name: 'Balance Hídrico', exact: true }).scrollIntoViewIfNeeded().catch(() => {});
    t('TABS riego visibles', await page.getByRole('button', { name: 'Balance Hídrico', exact: true }).isVisible().catch(() => false));
    await page.getByRole('button', { name: 'Balance Hídrico', exact: true }).click();
    await sleep(2000);
    t('TAB Balance funciona', (await page.locator('main').innerText()).includes('Balance Hídrico'));

    // Modal crear parcela en móvil
    await page.goto('http://localhost:5173/parcels', { waitUntil: 'domcontentloaded' });
    await sleep(2500);
    await page.click('button:has-text("Nueva Parcela")');
    await sleep(800);
    const modal = page.locator('text=Nueva Parcela').first();
    t('MODAL crear parcela visible', await modal.isVisible().catch(() => false));
    const mbox = await modal.boundingBox().catch(() => null);
    t('MODAL cabe en pantalla (≤390px)', mbox !== null && mbox.x >= 0 && mbox.x + mbox.width <= 395, `x=${mbox && Math.round(mbox.x)} w=${mbox && Math.round(mbox.width)}`);
    await overflowCheck('modal parcela');
    await page.keyboard.press('Escape').catch(() => {});
    await page.click('button:has-text("Cancelar")').catch(() => {});

    // Otras páginas sin overflow
    for (const [path, marker] of [
      ['/weather', 'Pronósticos del Clima'],
      ['/alerts', 'Alertas'],
      ['/crop-health', 'Salud de Cultivos'],
      ['/analytics', 'Análisis'],
      ['/profile', 'Mi Perfil'],
    ]) {
      await page.goto(`http://localhost:5173${path}`, { waitUntil: 'domcontentloaded' });
      await sleep(2500);
      const txt = await page.locator('main').innerText().catch(() => '');
      t(`PÁGINA móvil ${path}`, txt.includes(marker), txt.slice(0, 50));
      await overflowCheck(path);
    }
  } catch (e) {
    results.push({ name: 'MOBILE SUITE ERROR', ok: false, info: String(e).slice(0, 300) });
  }

  const passed = results.filter((r) => r.ok).length;
  return { summary: `${passed}/${results.length} passed`, results };
}
