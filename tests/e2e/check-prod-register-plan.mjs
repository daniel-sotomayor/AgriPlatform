import { shot } from './_creds.mjs';

export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const base = 'https://agriplatform-web.onrender.com';
  const api = 'https://agriplatform-api.onrender.com/api/v1';
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  await page.setViewportSize({ width: 1280, height: 1400 });

  const stamp = Date.now();
  const acc1 = { email: `plantest1-${stamp}@example.com`, password: 'Plan.12345', full_name: 'Plan Test Uno' };
  const acc2 = { email: `plantest2-${stamp}@example.com`, password: 'Plan.12345', full_name: 'Plan Test Dos' };
  const acc3 = { email: `plantest3-${stamp}@example.com`, password: 'Plan.12345', full_name: 'Plan Test Tres' };
  const acc4 = { email: `plantest4-${stamp}@example.com`, password: 'Plan.12345', full_name: 'Plan Test Cuatro' };

  // La fase API corre dentro de la página: hay que navegar antes (desde
  // about:blank el fetch sale con Origin: null y CORS lo bloquea).
  await page.goto(base + '/no-existe-404', { waitUntil: 'domcontentloaded' });

  // ============ FASE API ============
  const apiPhase = await page.evaluate(async ({ api, acc1, acc2 }) => {
    const out = {};
    const call = async (path, opts = {}, token = null) => {
      try {
        const r = await fetch(api + path, {
          ...opts,
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: 'Bearer ' + token } : {}),
            ...(opts.headers || {}),
          },
        });
        let body = null;
        try {
          body = await r.json();
        } catch {
          body = null;
        }
        return { status: r.status, body };
      } catch (e) {
        return { status: -1, body: String(e) };
      }
    };

    const r1 = await call('/auth/register', { method: 'POST', body: JSON.stringify(acc1) });
    out.reg1 = r1.status;
    out.planInicial = r1.body?.user?.plan ?? null;
    out.token1 = r1.body?.access_token || null;

    // PATCH /auth/plan
    out.patchPro = await call('/auth/plan', { method: 'PATCH', body: JSON.stringify({ plan: 'pro' }) }, out.token1);
    out.patchNoToken = await call('/auth/plan', { method: 'PATCH', body: JSON.stringify({ plan: 'pro' }) });
    out.patchInvalido = await call('/auth/plan', { method: 'PATCH', body: JSON.stringify({ plan: 'gold' }) }, out.token1);

    // persistencia: nuevo login devuelve el plan guardado
    const login1 = await call('/auth/login', { method: 'POST', body: JSON.stringify({ email: acc1.email, password: acc1.password }) });
    out.loginStatus1 = login1.status;
    out.loginBody1 = JSON.stringify(login1.body).slice(0, 300);
    out.loginPlan1 = login1.body?.user?.plan ?? null;

    // profile también lo expone
    out.profilePlan1 = (await call('/auth/profile', {}, out.token1)).body?.plan ?? null;

    // cuenta 2 queda en free
    const r2 = await call('/auth/register', { method: 'POST', body: JSON.stringify(acc2) });
    out.reg2 = r2.status;
    out.token2 = r2.body?.access_token || null;
    out.planInicial2 = r2.body?.user?.plan ?? null;
    const login2 = await call('/auth/login', { method: 'POST', body: JSON.stringify({ email: acc2.email, password: acc2.password }) });
    out.loginStatus2 = login2.status;
    out.loginBody2 = JSON.stringify(login2.body).slice(0, 300);
    out.loginPlan2 = login2.body?.user?.plan ?? null;

    return { ...out, patchStatus: out.patchPro.status, patchBody: JSON.stringify(out.patchPro.body), patchNoTokenStatus: out.patchNoToken.status, patchInvalidoStatus: out.patchInvalido.status };
  }, { api, acc1, acc2 });

  t('registro #1 → plan inicial "free"', apiPhase.planInicial === 'free', `plan=${apiPhase.planInicial}`);
  t('PATCH /auth/plan {pro} → 200', apiPhase.patchStatus === 200, `status=${apiPhase.patchStatus} ${apiPhase.patchBody}`);
  t('PATCH /auth/plan sin token → 401', apiPhase.patchNoTokenStatus === 401, `status=${apiPhase.patchNoTokenStatus}`);
  t('PATCH plan inválido "gold" → 400', apiPhase.patchInvalidoStatus === 400, `status=${apiPhase.patchInvalidoStatus}`);
  t('login posterior devuelve plan "pro" (persistido)', apiPhase.loginPlan1 === 'pro', `status=${apiPhase.loginStatus1} plan=${apiPhase.loginPlan1} body=${apiPhase.loginBody1}`);
  t('GET /auth/profile expone plan "pro"', apiPhase.profilePlan1 === 'pro', `plan=${apiPhase.profilePlan1}`);
  t('cuenta nueva #2 arranca en "free"', apiPhase.reg2 === 201 && apiPhase.loginPlan2 === 'free', `reg=${apiPhase.reg2} loginStatus=${apiPhase.loginStatus2} plan=${apiPhase.loginPlan2} body=${apiPhase.loginBody2}`);

  // ============ FASE UI: registro → plan ANTES de pago ============
  await page.goto(base + '/no-existe-404', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.goto(base + '/register', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  await page.fill('input[placeholder="Juan Pérez"]', acc3.full_name).catch(() => {});
  await page.fill('input[placeholder="tu@correo.com"]', acc3.email).catch(() => {});
  await page.fill('input[type="password"]', acc3.password).catch(() => {});
  // Teléfono (obligatorio): elegir Venezuela y número nacional de 10 dígitos.
  await page.click('[data-testid="phone-country-select"]').catch(() => {});
  await page.fill('[data-testid="phone-country-search"]', 'Venezuela').catch(() => {});
  await page.click('[data-testid="phone-country-option"]').catch(() => {});
  await page.fill('[data-testid="phone-national-input"]', '4242987214').catch(() => {});
  await page.click('button:has-text("Crear Cuenta")').catch(() => {});
  await sleep(5000);

  const planStep = page.locator('[data-testid="plan-step"]');
  t('tras crear cuenta aparece el paso de plan', (await planStep.count()) > 0, `count=${await planStep.count()}`);
  const freeCard = await page.locator('[data-testid="plan-card-free"]').isVisible().catch(() => false);
  const proCard = await page.locator('[data-testid="plan-card-pro"]').isVisible().catch(() => false);
  const bizCard = await page.locator('[data-testid="plan-card-business"]').isVisible().catch(() => false);
  t('tres planes visibles (free/pro/business)', freeCard && proCard && bizCard, `${freeCard}/${proCard}/${bizCard}`);
  const payBefore = await page.locator('[data-testid="checkout-page"]').count();
  t('SIN checkout antes de elegir plan', payBefore === 0, `checkout=${payBefore}`);
  await page.screenshot({ path: shot('prod-plan-step.png') }).catch(() => {});

  await page.locator('[data-testid="plan-card-pro"]').click().catch(() => {});
  await sleep(5000);
  const checkoutOpen = /\/checkout\//.test(page.url());
  const checkoutVisible = (await page.locator('[data-testid="checkout-page"]').count()) > 0;
  t('elegir Pro → abre el checkout cripto', checkoutOpen && checkoutVisible, `url=${page.url()}`);
  const amountTxt = await page.locator('[data-testid="checkout-amount"]').innerText().catch(() => '');
  t('checkout muestra monto USDT con 4 decimales', /9\.\d{4}\s*USDT/.test(amountTxt), amountTxt);
  await page.screenshot({ path: shot('prod-plan-pro-payment.png') }).catch(() => {});

  // pago (modo demo en producción) → activa el plan
  await page.locator('[data-testid="checkout-simulate-btn"]').click().catch(() => {});
  await sleep(4000);
  const confirmed = (await page.locator('[data-testid="checkout-confirmed"]').count()) > 0;
  t('simular pago (demo) → pago confirmado', confirmed, `url=${page.url()}`);

  // la sesión de acc3 quedó autenticada → Configuración muestra el plan real
  await page.goto(base + '/settings', { waitUntil: 'domcontentloaded' });
  await sleep(3500);
  const planName = await page.locator('[data-testid="current-plan-name"]').innerText().catch(() => '');
  const planBadge = await page.locator('[data-testid="current-plan-badge"]').innerText().catch(() => '');
  t('Configuración muestra "Plan Pro"', /Pro/i.test(planName), `name=[${planName}]`);
  t('badge de plan "ACTIVO"', /ACTIVO/i.test(planBadge), `badge=[${planBadge}]`);
  const planExpires = await page.locator('[data-testid="current-plan-expires"]').innerText().catch(() => '');
  t('vencimiento del plan visible (30 días)', /hasta/i.test(planExpires), `expires=[${planExpires}]`);
  await page.screenshot({ path: shot('prod-plan-settings.png') }).catch(() => {});

  // ============ FASE UI: plan GRATUITO omite el pago ============
  await page.goto(base + '/no-existe-404', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.goto(base + '/register', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  await page.fill('input[placeholder="Juan Pérez"]', acc4.full_name).catch(() => {});
  await page.fill('input[placeholder="tu@correo.com"]', acc4.email).catch(() => {});
  await page.fill('input[type="password"]', acc4.password).catch(() => {});
  await page.click('[data-testid="phone-country-select"]').catch(() => {});
  await page.fill('[data-testid="phone-country-search"]', 'Venezuela').catch(() => {});
  await page.click('[data-testid="phone-country-option"]').catch(() => {});
  await page.fill('[data-testid="phone-national-input"]', '4242987214').catch(() => {});
  await page.click('button:has-text("Crear Cuenta")').catch(() => {});
  await sleep(5000);
  await page.locator('[data-testid="plan-card-free"]').click().catch(() => {});
  await sleep(5000);
  const urlFinal = page.url();
  const payOnFree = await page.locator('[data-testid="checkout-page"]').count();
  t('plan free → entra directo sin checkout de pago', payOnFree === 0 && /\/dashboard$/.test(new URL(urlFinal).pathname), `url=${urlFinal} checkout=${payOnFree}`);

  // persistencia del plan free vía API (cuenta4)
  const freeCheck = await page.evaluate(async ({ api, acc4 }) => {
    const r = await fetch(api + '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: acc4.email, password: acc4.password }),
    });
    const j = await r.json().catch(() => ({}));
    return { status: r.status, plan: j.user?.plan ?? null };
  }, { api, acc4 });
  t('cuenta free persiste plan "free"', freeCheck.plan === 'free', JSON.stringify(freeCheck));

  // ============ LIMPIEZA ============
  const cleanup = await page.evaluate(async ({ api, accs }) => {
    const results = [];
    for (const acc of accs) {
      const login = await fetch(api + '/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: acc.email, password: acc.password }),
      });
      const j = await login.json().catch(() => ({}));
      const token = j.access_token;
      if (!token) {
        results.push(-1);
        continue;
      }
      const del = await fetch(api + '/auth/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ password: acc.password }),
      });
      results.push(del.status);
    }
    return results;
  }, { api, accs: [acc1, acc2, acc3, acc4] });
  t('limpieza: 4 cuentas desechables eliminadas', cleanup.every((s) => s === 200), JSON.stringify(cleanup));

  t('sin pageerror', errors.length === 0, errors.join(' | '));

  console.log('PROD_REGISTER_PLAN ' + JSON.stringify(out, null, 2));
  return out;
}
