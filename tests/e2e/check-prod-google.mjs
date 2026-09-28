export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const base = 'https://agriplatform-web.onrender.com';
  const api = 'https://agriplatform-api.onrender.com/api/v1';
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));

  // 1. Login renderiza con botón Google (prod tiene VITE_GOOGLE_CLIENT_ID)
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  const body = await page.locator('body').innerText();
  t('LOGIN renderiza', body.includes('Iniciar Sesión'));
  const gbtn = await page.locator('[data-testid="google-login-button"]').count();
  t('botón Google visible en prod', gbtn >= 1 && (await page.locator('[data-testid="google-login-button"]').first().isVisible()), `count=${gbtn}`);

  // 2. Bundle desplegado incluye el panel de setup de primera vez
  const hasSetupPanel = await page.evaluate(async () => {
    try {
      const html = await (await fetch('/')).text();
      const assets = [...html.matchAll(/src="(\/assets\/[^"]+\.js)"/g)].map((m) => m[1]);
      for (const a of assets) {
        const js = await (await fetch(a)).text();
        if (js.includes('Completa tu registro')) return true;
      }
    } catch (e) {
      return false;
    }
    return false;
  });
  t('bundle con GoogleSetupPanel ("Completa tu registro")', hasSetupPanel);

  // 2b. Bundle incluye el selector de países del campo de teléfono
  const hasCountrySelect = await page.evaluate(async () => {
    try {
      const html = await (await fetch('/')).text();
      const assets = [...html.matchAll(/src="(\/assets\/[^"]+\.js)"/g)].map((m) => m[1]);
      for (const a of assets) {
        const js = await (await fetch(a)).text();
        if (js.includes('phone-country-select')) return true;
      }
    } catch (e) {
      return false;
    }
    return false;
  });
  t('bundle con selector de país (phone-country-select)', hasCountrySelect);

  // 3. API: setup_token inválido → 400 "Token de configuración"
  const r1 = await page.evaluate(async (base) => {
    try {
      const res = await fetch(base + '/auth/google/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ setup_token: 'x'.repeat(40), password: 'Secret123', phone: '+584242987214' }),
      });
      return { status: res.status, body: (await res.text()).slice(0, 200) };
    } catch (e) {
      return { status: -1, body: String(e) };
    }
  }, api);
  t('complete: token inválido → 400 Token de configuración', r1.status === 400 && /configuraci/i.test(r1.body), `${r1.status} ${r1.body}`);

  // 3b. Teléfono E.164 con espacios/paréntesis pasa la validación (se normaliza)
  const r1b = await page.evaluate(async (base) => {
    try {
      const res = await fetch(base + '/auth/google/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ setup_token: 'x'.repeat(40), password: 'Secret123', phone: '+58 (424) 298-7214' }),
      });
      return { status: res.status, body: (await res.text()).slice(0, 200) };
    } catch (e) {
      return { status: -1, body: String(e) };
    }
  }, api);
  t('complete: E.164 con espacios pasa validación (llega al token)', r1b.status === 400 && /configuraci/i.test(r1b.body), `${r1b.status} ${r1b.body}`);

  // 3c. Número sin código de país → 400 "código de país"
  const r1c = await page.evaluate(async (base) => {
    try {
      const res = await fetch(base + '/auth/google/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ setup_token: 'x'.repeat(40), password: 'Secret123', phone: '4242987214' }),
      });
      return { status: res.status, body: (await res.text()).slice(0, 200) };
    } catch (e) {
      return { status: -1, body: String(e) };
    }
  }, api);
  t('complete: sin código de país → 400 (E.164 estricto)', r1c.status === 400 && /código de país/i.test(r1c.body), `${r1c.status} ${r1c.body}`);

  // 4. API: teléfono inválido → 400 validación
  const r2 = await page.evaluate(async (base) => {
    try {
      const res = await fetch(base + '/auth/google/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ setup_token: 'x'.repeat(40), password: 'Secret123', phone: 'no-tel' }),
      });
      return { status: res.status, body: (await res.text()).slice(0, 200) };
    } catch (e) {
      return { status: -1, body: String(e) };
    }
  }, api);
  t('complete: teléfono inválido → 400 validación', r2.status === 400, `${r2.status} ${r2.body}`);

  // 5. API: credencial Google falsa → 401 (GOOGLE_CLIENT_ID activo)
  const r3 = await page.evaluate(async (base) => {
    try {
      const res = await fetch(base + '/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential: 'x'.repeat(40) }),
      });
      return { status: res.status, body: (await res.text()).slice(0, 200) };
    } catch (e) {
      return { status: -1, body: String(e) };
    }
  }, api);
  t('/auth/google: credencial falsa → 401', r3.status === 401, `${r3.status} ${r3.body}`);

  // 6. Registro (email/clave) renderiza y su botón Google también
  await page.goto(base + '/register', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  t('REGISTER renderiza', (await page.locator('body').innerText()).includes('Registrarse'));

  // 7. Login por contraseña sigue funcionando (regresión)
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  await page.fill('input[type="email"]', 'daniel@agriplatform.com');
  await page.fill('input[type="password"]', 'Daniel.123');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/', { timeout: 20000 }).catch(() => {});
  await sleep(5000);
  t('LOGIN por contraseña OK', (await page.locator('main').innerText().catch(() => '')).includes('Dashboard'));

  t('sin pageerror', errors.length === 0, errors.join(' | '));

  console.log('PROD_GOOGLE ' + JSON.stringify(out, null, 2));
  return out;
}
