export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const base = 'https://agriplatform-web.onrender.com';
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  await page.setViewportSize({ width: 1280, height: 1400 });
  await page.route('**://fonts.googleapis.com/**', (r) => r.abort());

  const isDark = () => page.evaluate(() => document.documentElement.classList.contains('dark'));
  const getTheme = () => page.evaluate(() => localStorage.getItem('theme'));

  // ---------- 1) Sin flash: SO oscuro ⇒ tema aplicado antes de pintar ----------
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  const darkOnLoad = await isDark();
  t('SO oscuro → tema oscuro aplicado de inmediato (sin flash)', darkOnLoad === true, `dark=${darkOnLoad}`);
  await sleep(1500);
  await page.screenshot({ path: 'C:/Users/ADMINI~1/AppData/Local/Temp/opencode/prod-dark-login.png' }).catch(() => {});

  // ---------- 2) SO claro ⇒ tema claro ----------
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  t('SO claro → tema claro', (await isDark()) === false);
  await sleep(1200);
  await page.screenshot({ path: 'C:/Users/ADMINI~1/AppData/Local/Temp/opencode/prod-light-login.png' }).catch(() => {});

  // ---------- 3) Toggle en el header (sesión demo Daniel) ----------
  await page.evaluate(() => localStorage.clear());
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  await page.getByRole('button', { name: 'Daniel (Agricultor)' }).click().catch(() => {});
  await sleep(5000);
  const toggle = page.locator('[data-testid="theme-toggle"]');
  t('toggle de tema visible en el header', (await toggle.count()) > 0);

  // ciclo hasta dark (arranca en system + SO claro): system → light → dark
  for (let i = 0; i < 3 && !(await isDark()); i++) {
    await toggle.click();
    await sleep(500);
  }
  t('toggle llega al modo oscuro', (await isDark()) === true, `theme=${await getTheme()}`);
  await sleep(2500);
  await page.screenshot({ path: 'C:/Users/ADMINI~1/AppData/Local/Temp/opencode/prod-dark-dashboard.png' }).catch(() => {});

  // persistencia tras recarga
  await page.reload({ waitUntil: 'domcontentloaded' });
  await sleep(2500);
  t('tema persiste tras recargar', (await isDark()) === true, `theme=${await getTheme()}`);

  // ---------- 4) Settings → tarjeta Apariencia ----------
  await page.goto(base + '/settings', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="appearance-card"]', { timeout: 20000 });
  t('tarjeta "Apariencia" presente', true);
  await page.locator('[data-testid="theme-option-light"]').click();
  await sleep(600);
  const lightOk = (await isDark()) === false;
  await page.locator('[data-testid="theme-option-dark"]').click();
  await sleep(600);
  const darkOk = (await isDark()) === true;
  t('Apariencia alterna claro/oscuro', lightOk && darkOk, `light=${lightOk} dark=${darkOk}`);
  const hint = await page.locator('[data-testid="theme-hint"]').textContent().catch(() => '');
  t('hint del tema activo', /oscuro|claro|sistema/i.test(hint || ''), `hint=[${hint}]`);
  await sleep(1200);
  await page.screenshot({ path: 'C:/Users/ADMINI~1/AppData/Local/Temp/opencode/prod-dark-settings.png' }).catch(() => {});

  // ---------- 5) vuelve a sistema y limpia ----------
  await page.locator('[data-testid="theme-option-system"]').click();
  await sleep(500);
  t('opción Sistema restaura el tema del SO', (await getTheme()) === 'system', `theme=${await getTheme()}`);

  t('sin pageerror', errors.length === 0, errors.join(' | '));

  console.log('PROD_DARK ' + JSON.stringify(out, null, 2));
  return out;
}
