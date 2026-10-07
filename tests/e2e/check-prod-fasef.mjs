import { loginQuick, qaCreds } from './_creds.mjs';

export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const base = 'https://agriplatform-web.onrender.com';
  const api = 'https://agriplatform-api.onrender.com/api/v1';
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  await page.setViewportSize({ width: 1280, height: 1400 });
  await page.route('**://fonts.googleapis.com/**', (r) => r.abort());

  const qa = qaCreds();

  // La fase API corre dentro de la página: hay que navegar antes (desde
  // about:blank el fetch sale con Origin: null y CORS lo bloquea).
  await page.goto(base + '/no-existe-404', { waitUntil: 'domcontentloaded' });

  // ============ FASE API ============
  const apiPhase = await page.evaluate(async ({ api, qa }) => {
    const out = {};
    const call = async (path, opts = {}, token = null) => {
      try {
        const r = await fetch(api + path, {
          ...opts,
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: 'Bearer ' + token } : ''),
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

    const login = await call('/auth/login', { method: 'POST', body: JSON.stringify(qa) });
    out.login = login.status;
    const token = login.body?.access_token || null;

    // 1) crear intent pro
    const create = await call('/payments/intent', { method: 'POST', body: JSON.stringify({ plan: 'pro' }) }, token);
    out.create = create.status;
    out.intent = create.body;
    out.amount = Number(create.body?.amount_usd);
    out.decimals = (String(create.body?.amount_usd).split('.')[1] || '').length;

    // 2) plan inválido → 400 ; sin token → 401
    out.badPlan = await call('/payments/intent', { method: 'POST', body: JSON.stringify({ plan: 'free' }) }, token);
    out.noToken = await call('/payments/intent', { method: 'POST', body: JSON.stringify({ plan: 'pro' }) });

    // 3) estado pendiente
    const id = create.body?.id;
    out.getStatus = await call('/payments/intent/' + id, {}, token);

    // 4) intent ajeno/inexistente → 404
    out.notFound = await call('/payments/intent/00000000-0000-4000-8000-000000000000', {}, token);

    // 5) simular (demo) → confirmado + plan activo
    out.simulate = await call('/payments/intent/' + id + '/simulate', { method: 'POST' }, token);
    out.confirmStatus = out.simulate.body?.status;
    out.txHash = out.simulate.body?.tx_hash;

    // 6) el plan persiste con vencimiento (~30 días)
    const login2 = await call('/auth/login', { method: 'POST', body: JSON.stringify(qa) });
    out.planAfter = login2.body?.user?.plan ?? null;
    out.planExpires = login2.body?.user?.plan_expires_at ?? null;
    out.daysLeft = out.planExpires
      ? Math.round((new Date(out.planExpires).getTime() - Date.now()) / 86400000)
      : -1;

    // 7) historial
    const hist = await call('/payments/history', {}, token);
    out.history = hist.status;
    out.historyCount = Array.isArray(hist.body) ? hist.body.length : -1;
    out.historyFirstStatus = hist.body?.[0]?.status ?? null;

    // 8) simular dos veces → 400 (ya confirmado)
    out.simulateAgain = await call('/payments/intent/' + id + '/simulate', { method: 'POST' }, token);

    // 9) reset del plan de la cuenta QA para no ensuciar otros tests
    out.reset = await call('/auth/plan', { method: 'PATCH', body: JSON.stringify({ plan: 'free' }) }, token);
    out.planReset = (await call('/auth/profile', {}, token)).body?.plan ?? null;

    return out;
  }, { api, qa });

  t('POST /payments/intent {pro} → 201', apiPhase.create === 201, `status=${apiPhase.create} ${JSON.stringify(apiPhase.intent || {}).slice(0, 180)}`);
  // El backend genera amount_usd con toFixed(4), pero JSON descarta los ceros
  // finales (9.1570 → 9.157), así que se exige "máximo 4 decimales".
  t('monto pro en rango $9–$10 (máx. 4 decimales)', apiPhase.amount >= 9 && apiPhase.amount < 10 && apiPhase.decimals <= 4, `amount=${apiPhase.amount} decimals=${apiPhase.decimals}`);
  t('dirección destino válida 0x…40 + red BSC', /^0x[a-fA-F0-9]{40}$/.test(apiPhase.intent?.to_address || '') && apiPhase.intent?.network === 'BSC', `addr=${apiPhase.intent?.to_address} net=${apiPhase.intent?.network}`);
  t('modo demo + pending + ~60 min', apiPhase.intent?.mode === 'demo' && apiPhase.intent?.status === 'pending' && apiPhase.intent?.remaining_seconds > 3500, `mode=${apiPhase.intent?.mode} status=${apiPhase.intent?.status} left=${apiPhase.intent?.remaining_seconds}`);
  t('plan "free" en intent → 400 / sin token → 401', apiPhase.badPlan?.status === 400 && apiPhase.noToken?.status === 401, `badPlan=${apiPhase.badPlan?.status} noToken=${apiPhase.noToken?.status}`);
  t('GET intent propio → 200 pendiente / ajeno → 404', apiPhase.getStatus?.status === 200 && apiPhase.notFound?.status === 404, `own=${apiPhase.getStatus?.status} foreign=${apiPhase.notFound?.status}`);
  t('simular (demo) → confirmado con tx_hash', (apiPhase.simulate?.status === 201 || apiPhase.simulate?.status === 200) && apiPhase.confirmStatus === 'confirmed' && !!apiPhase.txHash, `status=${apiPhase.simulate?.status} confirm=${apiPhase.confirmStatus} tx=${apiPhase.txHash}`);
  t('plan pro persiste con vencimiento ~30 días', apiPhase.planAfter === 'pro' && apiPhase.daysLeft >= 29 && apiPhase.daysLeft <= 30, `plan=${apiPhase.planAfter} days=${apiPhase.daysLeft} expires=${apiPhase.planExpires}`);
  t('historial con el intent confirmado', apiPhase.history === 200 && apiPhase.historyCount >= 1 && apiPhase.historyFirstStatus === 'confirmed', `status=${apiPhase.history} count=${apiPhase.historyCount} first=${apiPhase.historyFirstStatus}`);
  t('simular dos veces → 400', apiPhase.simulateAgain?.status === 400, `status=${apiPhase.simulateAgain?.status}`);
  t('reset del plan de la cuenta QA → free', apiPhase.reset?.status === 200 && apiPhase.planReset === 'free', `reset=${apiPhase.reset?.status} plan=${apiPhase.planReset}`);

  // ============ FASE UI ============
  await page.goto(base + '/no-existe-404', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await sleep(3000);
  await loginQuick(page, sleep);
  await sleep(5000);

  await page.goto(base + '/settings', { waitUntil: 'domcontentloaded' });
  await sleep(3500);
  const planName = await page.locator('[data-testid="current-plan-name"]').innerText().catch(() => '');
  t('Settings: cuenta QA vuelve en Plan Gratuito', /Gratuito/i.test(planName), planName);

  await page.locator('[data-testid="upgrade-plan-btn"]').click().catch(() => {});
  await sleep(4000);
  t('botón de mejora abre /checkout/:id', /\/checkout\//.test(page.url()), page.url());
  t('checkout-page visible', (await page.locator('[data-testid="checkout-page"]').count()) > 0);

  const amount = await page.locator('[data-testid="checkout-amount"]').innerText().catch(() => '');
  t('UI: monto USDT 4 decimales', /9\.\d{4}\s*USDT/.test(amount), amount);
  const addr = (await page.locator('[data-testid="checkout-address"]').innerText().catch(() => '')).trim();
  t('UI: dirección 0x…40 visible', /^0x[a-f0-9]{40}$/i.test(addr), addr);
  t('UI: QR visible', await page.locator('[data-testid="checkout-qr"]').isVisible().catch(() => false));
  const countdown = await page.locator('[data-testid="checkout-countdown"]').innerText().catch(() => '');
  t('UI: countdown mm:ss', /Expira en \d{2}:\d{2}/.test(countdown), countdown);
  const mode = await page.locator('[data-testid="checkout-mode"]').innerText().catch(() => '');
  t('UI: badge MODO DEMO', /MODO DEMO/.test(mode), mode);
  await page.screenshot({ path: 'C:/Users/ADMINI~1/AppData/Local/Temp/opencode/prod-fasef-checkout.png' }).catch(() => {});

  // simular pago → confirmación + sesión actualizada
  await page.locator('[data-testid="checkout-simulate-btn"]').click().catch(() => {});
  await sleep(4000);
  t('UI: pago confirmado', (await page.locator('[data-testid="checkout-confirmed"]').count()) > 0, page.url());
  const planLocal = await page.evaluate(() => JSON.parse(localStorage.getItem('user') || '{}').plan);
  t('UI: sesión actualizada a pro', planLocal === 'pro', `plan=${planLocal}`);
  await page.screenshot({ path: 'C:/Users/ADMINI~1/AppData/Local/Temp/opencode/prod-fasef-confirmed.png' }).catch(() => {});

  await page.locator('[data-testid="checkout-settings-btn"]').click().catch(() => page.goto(base + '/settings'));
  await sleep(3500);
  const planName2 = await page.locator('[data-testid="current-plan-name"]').innerText().catch(() => '');
  const badge2 = await page.locator('[data-testid="current-plan-badge"]').innerText().catch(() => '');
  const expires2 = await page.locator('[data-testid="current-plan-expires"]').innerText().catch(() => '');
  t('UI: Settings muestra Plan Pro ACTIVO + vencimiento', /Pro/i.test(planName2) && /ACTIVO/i.test(badge2) && /hasta/i.test(expires2), `${planName2} | ${badge2} | ${expires2}`);

  // sidebar refleja el plan y lleva a Configuración
  const sidebarPlan = await page.locator('[data-testid="sidebar-plan-name"]').innerText().catch(() => '');
  t('sidebar muestra el plan activo', /Pro/i.test(sidebarPlan), sidebarPlan);

  // limpieza: la cuenta QA vuelve a free (no afecta otros tests)
  const cleanup = await page.evaluate(async ({ api, qa }) => {
    const login = await fetch(api + '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(qa),
    });
    const j = await login.json().catch(() => ({}));
    if (!j.access_token) return { status: -1 };
    const patch = await fetch(api + '/auth/plan', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + j.access_token },
      body: JSON.stringify({ plan: 'free' }),
    });
    const prof = await fetch(api + '/auth/profile', {
      headers: { Authorization: 'Bearer ' + j.access_token },
    });
    const pj = await prof.json().catch(() => ({}));
    return { status: patch.status, plan: pj.plan };
  }, { api, qa });
  t('limpieza: cuenta QA restaurada a free', cleanup.status === 200 && cleanup.plan === 'free', JSON.stringify(cleanup));

  t('sin pageerror', errors.length === 0, errors.join(' | '));

  console.log('PROD_FASEF ' + JSON.stringify(out, null, 2));
  return out;
}
