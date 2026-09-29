const BASE = 'http://localhost:5173';

export default async function run(page) {
  const out = [];
  const done = (n, ok, i = '') => out.push({ name: n, ok, info: String(i).slice(0, 300) });
  const apiSeen = [];
  page.on('request', (r) => { if (r.url().includes('api/v1')) apiSeen.push('REQ ' + r.method() + ' ' + r.url()); });
  page.on('console', (m) => { if (m.type() === 'error') apiSeen.push('CONSOLE ' + m.text().slice(0, 120)); });
  await page.setViewportSize({ width: 1280, height: 1500 });

  await page.route('**/api/v1/**', async (route) => {
    const url = route.request().url();
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    apiSeen.push('INTERCEPT ' + url);
    if (url.includes('/auth/google/complete'))
      return json(201, { access_token: 'tok-g', user: { id: 'u-g', email: 'g@gmail.com', full_name: 'G', role: 'farmer', plan: 'free', has_password: true } });
    if (url.includes('/auth/plan')) return json(200, { id: 'u-g', plan: route.request().postDataJSON()?.plan });
    return json(200, []);
  });

  await page.goto(BASE + '/no-existe-404', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.goto(BASE + '/register', { waitUntil: 'domcontentloaded' });
  await page.addScriptTag({ content: `window.__qaGoogleSetup();` });
  await page.waitForSelector('input[placeholder="Mínimo 6 caracteres"]', { timeout: 10000 });
  done('panel abierto', true);

  await page.fill('input[placeholder="Mínimo 6 caracteres"]', 'Secret123');
  await page.fill('input[placeholder="Repite tu contraseña"]', 'Secret123');
  await page.fill('input[data-testid="phone-national-input"]', '4242987214');
  const phoneVal = await page.locator('[data-testid="phone-validation"]').textContent().catch(() => '');
  const natVal = await page.locator('[data-testid="phone-national-input"]').inputValue().catch(() => '');
  done('phone state', true, `national=[${natVal}] validation=[${phoneVal}]`);

  await page.click('form button[type="submit"]:has-text("Crear cuenta")');
  await page.waitForTimeout(2500);
  const toast = await page.evaluate(() =>
    Array.from(document.querySelectorAll('[role="status"],[role="alert"]')).map((x) => x.textContent).join('|'),
  );
  const planVisible = await page.isVisible('[data-testid="plan-step"]');
  const payVisible = await page.isVisible('[data-testid="payment-step"]');
  const btnText = await page.locator('form button[type="submit"]').textContent().catch(() => '');
  done('tras submit', planVisible || payVisible, `plan=${planVisible} pay=${payVisible} toast=[${toast}] btn=[${btnText}] api=[${apiSeen.join('; ')}]`);
  return out;
}
