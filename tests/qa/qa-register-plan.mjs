const BASE = process.env.QA_BASE || 'http://localhost:5173';
const SHOT = 'C:/Users/ADMINI~1/AppData/Local/Temp/opencode';

export default async function run(page) {
  const out = [];
  const pageErrors = [];
  const planBodies = [];
  const apiSeen = [];
  const done = (name, ok, info = '') => out.push({ name, ok, info: String(info).slice(0, 220) });

  page.on('pageerror', (e) => pageErrors.push(String(e)));
  page.on('request', (r) => {
    if (r.url().includes('/auth/')) apiSeen.push('REQ ' + r.method() + ' ' + r.url());
  });
  page.on('response', (r) => {
    if (r.url().includes('/auth/')) apiSeen.push('RES ' + r.status() + ' ' + r.url());
  });
  page.on('requestfailed', (r) => {
    if (r.url().includes('/auth/')) apiSeen.push('FAIL ' + r.url() + ' ' + (r.failure()?.errorText || ''));
  });
  await page.setViewportSize({ width: 1280, height: 1500 });
  await page.route('**://fonts.googleapis.com/**', (r) => r.abort());

  await page.route('**/api/v1/**', async (route) => {
    const url = route.request().url();
    const json = (status, body) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (url.includes('/auth/register'))
      return json(201, {
        access_token: 'tok',
        user: { id: 'u-reg', email: 'nuevo@x.com', full_name: 'Nuevo', role: 'farmer', plan: 'free', has_password: true },
      });
    if (url.includes('/auth/plan')) {
      planBodies.push(route.request().postDataJSON());
      return json(200, { id: 'u-reg', plan: route.request().postDataJSON()?.plan });
    }
    if (url.includes('/auth/profile'))
      return json(200, { id: 'u-reg', email: 'nuevo@x.com', full_name: 'Nuevo', role: 'farmer', plan: 'pro', has_password: true });
    if (url.includes('/auth/google/complete'))
      return json(201, {
        access_token: 'tok-g',
        user: { id: 'u-g', email: 'g@gmail.com', full_name: 'G', role: 'farmer', plan: 'free', has_password: true },
      });
    return json(200, []);
  });

  const fresh = async () => {
    await page.goto(BASE + '/no-existe-404', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => localStorage.clear());
    await page.goto(BASE + '/register', { waitUntil: 'domcontentloaded' });
  };

  const fillRegister = async (tag) => {
    await page.fill('input[placeholder="Juan Pérez"]', `QA ${tag}`);
    await page.fill('input[placeholder="tu@correo.com"]', `qa-${tag}@x.com`);
    await page.fill('input[placeholder="Mínimo 8 caracteres"]', 'Secret123');
    await page.click('button:has-text("Crear Cuenta")');
    try {
      await page.waitForSelector('[data-testid="plan-step"]', { timeout: 15000 });
    } catch (e) {
      const toastText = await page
        .evaluate(() =>
          Array.from(document.querySelectorAll('[role="status"],[role="alert"]'))
            .map((x) => x.textContent)
            .join('|'),
        )
        .catch(() => '');
      done('DEBUG plan-step timeout', false, `api=[${apiSeen.join('; ')}] toast=[${toastText}]`);
      throw e;
    }
  };

  try {
    // ---------- 1) Registro clásico: plan ANTES de pago ----------
    await fresh();
    await fillRegister('uno');
    done('1. plan-step visible tras crear cuenta', true);

    const freeCard = await page.isVisible('[data-testid="plan-card-free"]');
    const proCard = await page.isVisible('[data-testid="plan-card-pro"]');
    const bizCard = await page.isVisible('[data-testid="plan-card-business"]');
    done('2. tres planes: free/pro/business', freeCard && proCard && bizCard, `${freeCard}/${proCard}/${bizCard}`);

    const payBefore = await page.isVisible('[data-testid="payment-step"]');
    done('3. SIN paso de pago antes de elegir plan', !payBefore, `payment-step=${payBefore}`);
    await page.screenshot({ path: `${SHOT}/qa-plan-step.png` });

    await page.click('[data-testid="plan-card-pro"]');
    await page.waitForSelector('[data-testid="payment-step"]', { timeout: 15000 });
    done('4. plan Pro → aparece paso de pago', true);
    await page.screenshot({ path: `${SHOT}/qa-plan-pro-payment.png` });
    done('5. PATCH /auth/plan con {plan:"pro"}', planBodies.some((b) => b?.plan === 'pro'), JSON.stringify(planBodies));

    // ---------- 2) Plan GRATUITO: se omite el pago ----------
    await fresh();
    await fillRegister('dos');
    await page.click('[data-testid="plan-card-free"]');
    await page.waitForFunction(() => location.pathname === '/', { timeout: 15000 });
    const payOnFree = await page.isVisible('[data-testid="payment-step"]');
    done('6. plan free → entra directo (sin pago)', !payOnFree, `url=${await page.url()}`);
    done('7. PATCH /auth/plan con {plan:"free"}', planBodies.some((b) => b?.plan === 'free'));
    await page.screenshot({ path: `${SHOT}/qa-plan-free-done.png` });

    // ---------- 3) Flujo Google: setup → plan → pago ----------
    await fresh();
    await page.addScriptTag({ content: `window.__qaGoogleSetup();` });
    await page.waitForSelector('input[placeholder="Mínimo 6 caracteres"]', { timeout: 10000 });
    await page.fill('input[placeholder="Mínimo 6 caracteres"]', 'Secret123');
    await page.fill('input[placeholder="Repite tu contraseña"]', 'Secret123');
    await page.fill('input[data-testid="phone-national-input"]', '4242987214');
    await page.click('form button[type="submit"]:has-text("Crear cuenta")');
    try {
      await page.waitForSelector('[data-testid="plan-step"]', { timeout: 15000 });
    } catch (e) {
      const toastText = await page
        .evaluate(() =>
          Array.from(document.querySelectorAll('[role="status"],[role="alert"]'))
            .map((x) => x.textContent)
            .join('|'),
        )
        .catch(() => '');
      const valText = await page
        .locator('[data-testid="phone-validation"]')
        .textContent()
        .catch(() => '');
      done('DEBUG google plan-step timeout', false, `api=[${apiSeen.join('; ')}] toast=[${toastText}] phoneVal=[${valText}]`);
      throw e;
    }
    done('8. Google setup → plan-step', true);
    await page.click('[data-testid="plan-card-business"]');
    await page.waitForSelector('[data-testid="payment-step"]', { timeout: 15000 });
    done('9. Google: business → paso de pago', planBodies.some((b) => b?.plan === 'business'), JSON.stringify(planBodies));
    await page.screenshot({ path: `${SHOT}/qa-plan-google.png` });

    done('10. sin pageerror', pageErrors.length === 0, pageErrors.join(' | '));

  } catch (e) {
    done("FALLO general", false, String(e).slice(0, 200));
  }
  return out;
}
