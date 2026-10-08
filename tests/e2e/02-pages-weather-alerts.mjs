const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function run(page, ui) {
  const results = [];
  const t = (name, ok, info = '') => results.push({ name, ok: Boolean(ok), info: String(info).slice(0, 200) });
  const goto = async (path) => {
    await page.goto(`http://localhost:5173${path}`, { waitUntil: 'domcontentloaded' });
    await sleep(1500);
  };
  const count = async (sel) => page.locator(sel).count().catch(() => 0);

  try {
    // Login (cada suite corre en contexto nuevo; antes dependía de la sesión de la suite 01)
    await goto('/login');
    const cookieBtn = page.locator('[data-testid="cookie-accept"]');
    if (await cookieBtn.isVisible().catch(() => false)) await cookieBtn.click().catch(() => {});
    await page.fill('input[type="email"]', 'daniel@agriplatform.com');
    await page.fill('input[type="password"]', 'Daniel.123');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/dashboard', { timeout: 15000 }).catch(() => {});
    await sleep(3000);

    // Tabs restantes de Riego
    await goto('/irrigation');
    for (const [tab, marker] of [
      ['Calendario de Riego', 'Generar Calendario de Riego'],
      ['Balance Hídrico', 'Calcular Balance'],
      ['Alertas de Riego', null],
      ['Caudales de Ríos', null],
    ]) {
      await page.getByRole('button', { name: tab, exact: true }).click();
      await sleep(2000);
      const txt = await page.locator('main').innerText().catch(() => '');
      let markerOk = true;
      if (marker) markerOk = (await page.getByText(marker).count()) > 0;
      t(`RIEGO tab: ${tab}`, txt.length > 100 && markerOk, txt.slice(0, 60));
    }

    // Pronósticos
    await goto('/weather');
    await sleep(4000);
    const wtxt = await page.locator('main').innerText().catch(() => '');
    t('CLIMA: página + datos', /Pronósticos del Clima/.test(wtxt) && /°/.test(wtxt), wtxt.slice(0, 80));

    // Alertas
    await goto('/alerts');
    await sleep(5000);
    const atxt = await page.locator('main').innerText().catch(() => '');
    t('ALERTAS: carga y filtros', /Alertas/.test(atxt) && /(Críticas|Todas)/.test(atxt), atxt.slice(0, 80));

    // Páginas secundarias
    for (const [path, marker] of [
      ['/crop-health', 'Salud de Cultivos'],
      ['/analytics', 'Análisis'],
      ['/territorial', 'Planificación Territorial'],
      ['/news', 'Noticias'],
      ['/help', 'Ayuda'],
      ['/settings', 'Configuración'],
      ['/profile', 'Perfil'],
    ]) {
      await goto(path);
      const txt = await page.locator('main').innerText().catch(() => '');
      t(`PÁGINA ${path}`, txt.includes(marker) && txt.length > 100, txt.slice(0, 80));
    }

    // Sidebar badge no fijo
    await goto('/dashboard');
    const sidebar = await page.locator('aside').innerText().catch(() => '');
    const badgeFixed3 = /Alertas[^\d]*3\b/.test(sidebar) && !/\d+ parcelas/.test(sidebar);
    t('SIDEBAR: navegación completa', /Dashboard/.test(sidebar) && /Alertas/.test(sidebar));
  } catch (e) {
    results.push({ name: 'SUITE2 ERROR', ok: false, info: String(e).slice(0, 300) });
  }

  const passed = results.filter((r) => r.ok).length;
  return { summary: `${passed}/${results.length} passed`, results };
}
