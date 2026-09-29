export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const base = 'http://localhost:5173';
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));

  await page.setViewportSize({ width: 1280, height: 1400 });
  await page.route('**://fonts.googleapis.com/**', (r) => r.abort());

  let intent = null;
  const profile = {
    id: 'u1',
    email: 'daniel@agriplatform.com',
    full_name: 'Daniel Perez',
    role: 'farmer',
    phone: '+584121234567',
    plan: 'free',
    plan_expires_at: null,
    has_password: true,
  };
  const userSeed = { id: 'u1', email: profile.email, full_name: profile.full_name, role: 'farmer', plan: 'free' };

  await page.addInitScript((u) => {
    localStorage.setItem('token', 'fake-jwt');
    localStorage.setItem('user', JSON.stringify(u));
  }, userSeed);

  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace(/^.*\/api\/v1/, '');
    const method = req.method();
    const json = (obj, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(obj) });

    if (path === '/payments/intent' && method === 'POST') {
      const body = JSON.parse(req.postData() || '{}');
      intent = {
        id: 'int-' + Math.random().toString(36).slice(2, 8),
        plan: body.plan,
        amount_usd: body.plan === 'pro' ? 9.4137 : 29.7712,
        to_address: '0x1111111111111111111111111111111111111111',
        network: 'BSC',
        token_symbol: 'USDT',
        status: 'pending',
        tx_hash: null,
        expires_at: new Date(Date.now() + 3600000).toISOString(),
        remaining_seconds: 3600,
        mode: 'demo',
      };
      return json(intent, 201);
    }
    const mInt = path.match(/^\/payments\/intent\/([^/]+)$/);
    if (mInt && method === 'GET') {
      if (!intent || intent.id !== mInt[1]) return json({ message: 'no existe' }, 404);
      return json(intent);
    }
    const mSim = path.match(/^\/payments\/intent\/([^/]+)\/simulate$/);
    if (mSim && method === 'POST') {
      intent.status = 'confirmed';
      intent.tx_hash = 'demo_' + intent.id;
      intent.confirmed_at = new Date().toISOString();
      profile.plan = intent.plan;
      profile.plan_expires_at = new Date(Date.now() + 30 * 86400000).toISOString();
      return json(intent);
    }
    if (path === '/payments/history') return json(intent ? [intent] : []);
    if (path === '/auth/profile') return json(profile);
    if (path === '/payment-methods') return json([]);
    return json({});
  });

  // ---- 1) Settings → botón de mejora → checkout ----
  await page.goto(base + '/settings', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  const planName = await page.locator('[data-testid="current-plan-name"]').innerText().catch(() => '');
  t('Settings: Plan Gratuito visible', /Gratuito/i.test(planName), planName);

  await page.locator('[data-testid="upgrade-plan-btn"]').click().catch(() => {});
  await sleep(2500);
  t('abre /checkout/:id', /\/checkout\//.test(page.url()), page.url());
  t('checkout-page presente', (await page.locator('[data-testid="checkout-page"]').count()) > 0);

  const amount = await page.locator('[data-testid="checkout-amount"]').innerText().catch(() => '');
  t('monto con 4 decimales USDT', /9\.\d{4}\s*USDT/.test(amount), amount);
  const addr = (await page.locator('[data-testid="checkout-address"]').innerText().catch(() => '')).trim();
  t('dirección destino 0x de 40 hex', /^0x[a-f0-9]{40}$/i.test(addr), addr);
  t('QR visible', await page.locator('[data-testid="checkout-qr"]').isVisible().catch(() => false));
  const countdown = await page.locator('[data-testid="checkout-countdown"]').innerText().catch(() => '');
  t('countdown con formato mm:ss', /Expira en \d{2}:\d{2}/.test(countdown), countdown);
  const mode = await page.locator('[data-testid="checkout-mode"]').innerText().catch(() => '');
  t('badge MODO DEMO', /MODO DEMO/.test(mode), mode);
  const net = await page.locator('[data-testid="checkout-network"]').innerText().catch(() => '');
  t('red BEP-20/BSC indicada', /BSC|BEP-20/i.test(net), net);
  await page.screenshot({ path: 'C:/Users/ADMINI~1/AppData/Local/Temp/opencode/qa-fasef-checkout.png' }).catch(() => {});

  // ---- 2) Simular pago (demo) → confirmado ----
  await page.locator('[data-testid="checkout-simulate-btn"]').click().catch(() => {});
  await sleep(2500);
  t('estado confirmado tras simular', (await page.locator('[data-testid="checkout-confirmed"]').count()) > 0);
  const planAfter = await page.evaluate(() => JSON.parse(localStorage.getItem('user') || '{}').plan);
  t('sesión actualizada a pro', planAfter === 'pro', `plan=${planAfter}`);
  const confirmedPlan = await page.locator('[data-testid="checkout-confirmed-plan"]').innerText().catch(() => '');
  t('muestra plan confirmado', /Pro/i.test(confirmedPlan), confirmedPlan);
  await page.screenshot({ path: 'C:/Users/ADMINI~1/AppData/Local/Temp/opencode/qa-fasef-confirmed.png' }).catch(() => {});

  // ---- 3) Settings refleja Pro + vencimiento ----
  await page.locator('[data-testid="checkout-settings-btn"]').click().catch(() => page.goto(base + '/settings'));
  await sleep(2500);
  const planName2 = await page.locator('[data-testid="current-plan-name"]').innerText().catch(() => '');
  const badge2 = await page.locator('[data-testid="current-plan-badge"]').innerText().catch(() => '');
  const expires2 = await page.locator('[data-testid="current-plan-expires"]').innerText().catch(() => '');
  t(
    'Settings: Plan Pro ACTIVO con vencimiento',
    /Pro/i.test(planName2) && /ACTIVO/i.test(badge2) && /hasta/i.test(expires2),
    `${planName2} | ${badge2} | ${expires2}`,
  );
  await page.screenshot({ path: 'C:/Users/ADMINI~1/AppData/Local/Temp/opencode/qa-fasef-settings-pro.png' }).catch(() => {});

  // ---- 4) Intent expirado → renovar ----
  intent.status = 'expired';
  intent.remaining_seconds = 0;
  await page.goto(base + '/checkout/' + intent.id, { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  const expired = (await page.locator('[data-testid="checkout-expired"]').count()) > 0;
  const renew = (await page.locator('[data-testid="checkout-renew-btn"]').count()) > 0;
  t('estado expirado con botón renovar', expired && renew, `expired=${expired} renew=${renew}`);
  await page.screenshot({ path: 'C:/Users/ADMINI~1/AppData/Local/Temp/opencode/qa-fasef-expired.png' }).catch(() => {});

  await page.locator('[data-testid="checkout-renew-btn"]').click().catch(() => {});
  await sleep(2000);
  const renewed = (await page.locator('[data-testid="checkout-simulate-btn"]').count()) > 0;
  t('renovar genera nuevo intento pendiente', renewed, `url=${page.url()}`);

  t('sin pageerror', errors.length === 0, errors.join(' | '));

  console.log('QA_FASEF ' + JSON.stringify(out, null, 2));
  return out;
}
