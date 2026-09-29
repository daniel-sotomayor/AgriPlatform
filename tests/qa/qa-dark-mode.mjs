const BASE = 'http://localhost:5173';
const SHOT = 'C:/Users/ADMINI~1/AppData/Local/Temp/opencode';

export default async function run(page) {
  const out = [];
  const pageErrors = [];
  const done = (n, ok, i = '') => out.push({ name: n, ok: !!ok, info: String(i).slice(0, 250) });
  const isDark = () => page.evaluate(() => document.documentElement.classList.contains('dark'));

  page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 160)));
  await page.setViewportSize({ width: 1280, height: 1400 });
  await page.route('**://fonts.googleapis.com/**', (r) => r.abort());

  await page.route('**/api/v1/**', async (route) => {
    const url = route.request().url();
    const json = (status, body) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (url.includes('/auth/profile'))
      return json(200, {
        id: 'u1', email: 'qa@x.com', full_name: 'QA Dark', role: 'farmer',
        phone: '+573001234567', plan: 'pro', has_password: true,
      });
    return json(200, []);
  });

  const setLocalUser = async () => {
    await page.goto(BASE + '/no-existe-404', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('token', 'fake-token');
      localStorage.setItem(
        'user',
        JSON.stringify({ id: 'u1', email: 'qa@x.com', full_name: 'QA Dark', role: 'farmer', plan: 'pro', has_password: true }),
      );
    });
  };

  // ---------- 1) Sin flash: SO con oscuro ⇒ dark aplicado antes de pintar ----------
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded' });
  const darkOnLoad = await isDark();
  done('arranque con SO oscuro → tema oscuro ya aplicado (sin flash)', darkOnLoad === true);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${SHOT}/qa-dark-login.png` });

  // ---------- 2) SO claro ⇒ light ----------
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded' });
  const lightOnLoad = await isDark();
  done('arranque con SO claro → tema claro', lightOnLoad === false);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOT}/qa-light-login.png` });

  // ---------- 3) Toggle en el header: ciclo claro → oscuro → sistema ----------
  await setLocalUser();
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="theme-toggle"]', { timeout: 20000 });
  await page.waitForTimeout(2500);
  const before = await isDark();
  await page.locator('[data-testid="theme-toggle"]').click();
  await page.waitForTimeout(400);
  const afterOne = await isDark();
  await page.locator('[data-testid="theme-toggle"]').click();
  await page.waitForTimeout(400);
  const afterTwo = await isDark();
  await page.locator('[data-testid="theme-toggle"]').click();
  await page.waitForTimeout(400);
  const afterThree = await isDark();
  done(
    'ciclo del toggle (system → light → dark → system)',
    before === false && afterOne === false && afterTwo === true && afterThree === false,
    `ini,l,d,s = ${before},${afterOne},${afterTwo},${afterThree}`,
  );

  // dashboard en oscuro (cicla el toggle hasta llegar a dark)
  for (let i = 0; i < 3 && !(await isDark()); i++) {
    await page.locator('[data-testid="theme-toggle"]').click();
    await page.waitForTimeout(400);
  }
  done('dashboard en oscuro', (await isDark()) === true);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${SHOT}/qa-dark-dashboard.png` });

  // ---------- 4) Settings: tarjeta Apariencia ----------
  await page.goto(BASE + '/settings', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="appearance-card"]', { timeout: 20000 });
  await page.locator('[data-testid="theme-option-light"]').click();
  await page.waitForTimeout(400);
  const optLight = !(await isDark());
  await page.locator('[data-testid="theme-option-dark"]').click();
  await page.waitForTimeout(400);
  const optDark = await isDark();
  done('Settings alterna claro/oscuro', optLight && optDark, `light=${optLight} dark=${optDark}`);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${SHOT}/qa-dark-settings.png` });

  // persistencia tras recarga (localStorage)
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  done('tema persiste tras recargar', (await isDark()) === true);
  const hintText = await page.locator('[data-testid="theme-hint"]').textContent().catch(() => '');
  done('hint de apariencia', /oscuro/i.test(hintText || ''), `hint=[${hintText}]`);

  // vuelve a sistema para no dejar residuo
  await page.locator('[data-testid="theme-option-system"]').click();
  await page.waitForTimeout(300);

  done('sin pageerror', pageErrors.length === 0, pageErrors.join(' | '));
  return out;
}
