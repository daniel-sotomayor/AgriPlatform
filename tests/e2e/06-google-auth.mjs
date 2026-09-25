const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function run(page, ui) {
  const results = [];
  const t = (name, ok, info = '') => results.push({ name, ok: Boolean(ok), info: String(info).slice(0, 200) });

  try {
    // Login page: botón Google oculto si no hay VITE_GOOGLE_CLIENT_ID
    await page.goto('http://localhost:5173/login', { waitUntil: 'domcontentloaded' });
    await sleep(2500);
    t('LOGIN renderiza', (await page.locator('main, body').first().innerText()).includes('Iniciar Sesión'));
    const gbtn = await page.locator('[data-testid="google-login-button"]').count();
    t('BOTÓN Google oculto sin configurar (default)', gbtn === 0, `count=${gbtn}`);
    t('Login sin errores de layout', (await page.evaluate(() => document.documentElement.scrollWidth)) <= 391);

    // Login normal sigue funcionando
    await page.fill('input[type="email"]', 'daniel@agriplatform.com');
    await page.fill('input[type="password"]', 'Daniel.123');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/', { timeout: 15000 }).catch(() => {});
    await sleep(3500);
    t('LOGIN por contraseña OK', (await page.locator('main').innerText()).includes('Dashboard'));

    // logout
    await page.goto('http://localhost:5173/login', { waitUntil: 'domcontentloaded' });
    await sleep(1500);

    // Register page
    await page.goto('http://localhost:5173/register', { waitUntil: 'domcontentloaded' });
    await sleep(2500);
    t('REGISTER renderiza', (await page.locator('body').innerText()).includes('Registrarse'));
    const gbtn2 = await page.locator('[data-testid="google-login-button"]').count();
    t('REGISTER botón Google oculto sin configurar', gbtn2 === 0, `count=${gbtn2}`);

    // Backend: endpoint responde con JSON limpio
    const res = await page.evaluate(async () => {
      try {
        const r = await fetch('/api/v1/auth/google', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ credential: 'x'.repeat(40) }),
        });
        return { status: r.status, body: (await r.text()).slice(0, 200) };
      } catch (e) {
        return { status: -1, body: String(e) };
      }
    });
    t('API /auth/google responde 400 no-configurado', res.status === 400 && res.body.includes('GOOGLE_CLIENT_ID'), `${res.status} ${res.body}`);
  } catch (e) {
    results.push({ name: 'AUTH QA ERROR', ok: false, info: String(e).slice(0, 300) });
  }

  const passed = results.filter((r) => r.ok).length;
  return { summary: `${passed}/${results.length} passed`, results };
}
