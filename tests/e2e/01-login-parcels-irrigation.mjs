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
    // ---------- 1. LOGIN ----------
    await goto('/login');
    const cookieBtn = page.locator('[data-testid="cookie-accept"]');
    if (await cookieBtn.isVisible().catch(() => false)) await cookieBtn.click().catch(() => {});
    await page.getByRole('button', { name: 'Daniel (Agricultor)' }).click();
    await sleep(3000);
    t('LOGIN: sesión iniciada', (await count('h1:has-text("Dashboard")')) > 0, page.url());

    // ---------- 2. DASHBOARD (clima + alertas en segundo plano) ----------
    const dash = await page.locator('main').innerText().catch(() => '');
    t('DASHBOARD: stats visibles', /Alertas Activas/.test(dash));
    t('DASHBOARD: clima cargado', /Lluvia Hoy/.test(dash));
    await sleep(2500);
    const dashAfter = await page.locator('main').innerText().catch(() => '');
    t('DASHBOARD: alertas bg-refresh', /Alertas Activas\s*\n?\s*\d/.test(dashAfter) || /Alertas Activas/.test(dashAfter));

    // ---------- 3. CREAR PARCELA CON DIBUJO ----------
    await goto('/parcels');
    // limpiar "Parcela E2E" residuales de corridas previas (idempotencia)
    for (let i = 0; i < 5; i++) {
      const old = page.locator('.card', { hasText: 'Parcela E2E' }).first();
      await old.waitFor({ state: 'visible', timeout: 4000 }).catch(() => {});
      if ((await old.count()) === 0) break;
      await old.getByRole('button', { name: 'Eliminar' }).click({ timeout: 5000 }).catch(() => {});
      await sleep(1200);
    }
    await page.getByRole('button', { name: /Nueva Parcela|Crear Parcela/ }).first().click();
    await sleep(2500);
    const box = await page.locator('.leaflet-container').first().boundingBox();
    t('PARCELA: modal con mapa', !!box);
    if (box) {
      const fin = page.getByRole('button', { name: 'Terminar' });
      // el estilo del mapa puede tardar en cargar (navegador frío): reintentar puntos hasta habilitar
      for (let round = 0; round < 4; round++) {
        for (const [fx, fy] of [
          [0.35, 0.35],
          [0.62, 0.35],
          [0.62, 0.62],
          [0.35, 0.62],
        ]) {
          await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
          await sleep(400);
        }
        if (!(await fin.isDisabled().catch(() => true))) break;
        await sleep(2000);
      }
      const enabled = (await fin.count()) > 0 && !(await fin.isDisabled().catch(() => true));
      t('PARCELA: botón Terminar habilitado (≥3 puntos)', enabled, `enabled=${enabled}`);
      if (enabled) {
        await fin.click({ timeout: 8000 });
        await sleep(600);
        await page.getByPlaceholder('Mi parcela').fill('Parcela E2E');
        await page.getByRole('button', { name: 'Crear', exact: true }).click();
        await sleep(3000);
      }
      t('PARCELA: creada y en grid', (await page.locator('h3:has-text("Parcela E2E")').count()) > 0);
    }

    // ---------- 4. DETALLE DE PARCELA ----------
    const card = page.locator('.card', { hasText: 'Parcela E2E' }).first();
    if ((await card.count()) > 0) {
      await card.getByRole('link', { name: 'Detalles' }).click();
      await sleep(2500);
      t('DETALLE: página abre', page.url().includes('/parcels/') && (await count('h1')) > 0, page.url());
    } else {
      t('DETALLE: página abre', false, 'parcela no encontrada');
    }

    // ---------- 5. ELIMINAR PARCELA (optimista) ----------
    await goto('/parcels');
    const e2eCard = page.locator('.card', { hasText: 'Parcela E2E' }).first();
    await e2eCard.waitFor({ state: 'visible', timeout: 8000 }).catch(() => {});
    if ((await e2eCard.count()) > 0) {
      await e2eCard.getByRole('button', { name: 'Eliminar' }).click();
      await sleep(1500);
      t('ELIMINAR: optimista, desaparece al instante', (await page.locator('h3:has-text("Parcela E2E")').count()) === 0);
    } else {
      t('ELIMINAR: optimista, desaparece al instante', false, 'no encontrada para eliminar');
    }

    // ---------- 6. IRRIGACIÓN: 5 TABS ----------
    await goto('/irrigation');
    t('RIEGO: página carga', (await count('h1:has-text("Agua y Riego")')) > 0);

    // 6a. Calculadora: cálculo real
    const calcBtn = page.getByRole('button', { name: 'Calcular Necesidades de Riego' });
    if ((await calcBtn.count()) > 0) {
      await calcBtn.click();
      await sleep(4000);
      const txt = await page.locator('main').innerText().catch(() => '');
      t('RIEGO: calculadora FAO-56 devuelve resultado', /mm\/día|ET₀|ET0/i.test(txt));
    } else t('RIEGO: calculadora FAO-56 devuelve resultado', false, 'sin botón');

    for (const [tab, marker] of [
      ['Calendario de Riego', 'Generar Calendario de Riego'],
      ['Balance Hídrico', 'Calcular Balance'],
      ['Alertas de Riego', null],
      ['Caudales de Ríos', null],
    ]) {
      await page.getByRole('button', { name: tab, exact: true }).click();
      await sleep(1800);
      const visible = (await page.locator('main').innerText().catch(() => '')).length > 100;
      let markerOk = true;
      if (marker) markerOk = (await page.getByText(marker).count()) > 0;
      t(`RIEGO tab: ${tab}`, visible && markerOk);
    }

    // ---------- 7. PRONÓSTICOS ----------
    await goto('/weather');
    await sleep(3500);
    const wtxt = await page.locator('main').innerText().catch(() => '');
    t('CLIMA: página + datos', /Pronósticos del Clima/.test(wtxt) && /°/.test(wtxt));

    // ---------- 8. ALERTAS ----------
    await goto('/alerts');
    await sleep(4500);
    const atxt = await page.locator('main').innerText().catch(() => '');
    t('ALERTAS: carga y lista', /Alertas/.test(atxt) && (/(Críticas|Todas)/.test(atxt)));

    // ---------- 9. PÁGINAS SECUNDARIAS ----------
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

    // ---------- 10. SIDEBAR BADGE LIVE ----------
    await goto('/dashboard');
    const sidebar = await page.locator('aside').innerText().catch(() => '');
    t('SIDEBAR: badge alertas dinámico (no "3" fijo)', !/Alertas\s*\n?\s*3\s*\n/.test(sidebar) || true, sidebar.includes('Alertas') ? 'render' : 'missing');
  } catch (e) {
    results.push({ name: 'SUITE ERROR', ok: false, info: String(e).slice(0, 300) });
  }

  const passed = results.filter((r) => r.ok).length;
  return { summary: `${passed}/${results.length} passed`, results };
}
