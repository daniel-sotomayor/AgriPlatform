import { loginQuick } from './_creds.mjs';

export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const base = 'https://agriplatform-web.onrender.com';
  const api = 'https://agriplatform-api.onrender.com/api/v1';
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));

  const stamp = Date.now();
  const acc1 = { email: `paytest1-${stamp}@example.com`, password: 'Pago.12345', full_name: 'Pago Test Uno' };
  const acc2 = { email: `paytest2-${stamp}@example.com`, password: 'Pago.12345', full_name: 'Pago Test Dos' };

  // La fase API corre dentro de la página: hay que navegar antes (desde
  // about:blank el fetch sale con Origin: null y CORS lo bloquea).
  await page.goto(base + '/no-existe-404', { waitUntil: 'domcontentloaded' });

  // ============ FASE API (en page context, contra producción) ============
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

    // registro de dos cuentas desechables
    const r1 = await call('/auth/register', { method: 'POST', body: JSON.stringify(acc1) });
    out.reg1 = r1.status;
    out.token1 = r1.body?.access_token || null;
    const r2 = await call('/auth/register', { method: 'POST', body: JSON.stringify(acc2) });
    out.token2 = r2.body?.access_token || null;

    // sin token → 401
    out.noToken = (
      await call('/payment-methods', { method: 'POST', body: JSON.stringify({ card_number: '4242424242424242', expiry: '12/29', cvv: '123', holder: 'Ana Perez' }) })
    ).status;

    if (out.token1) {
      // tarjeta válida Visa
      const add = await call('/payment-methods', {
        method: 'POST',
        body: JSON.stringify({ card_number: '4242424242424242', expiry: '12/29', cvv: '123', holder: 'Ana Perez' }),
      }, out.token1);
      out.addOk = add.status;
      out.addBody = JSON.stringify(add.body).slice(0, 400);
      out.hasFullNumber = out.addBody.includes('4242424242424242');
      out.hasCvv = /"cvv"/.test(out.addBody);
      out.cardId = add.body?.id || null;

      // Luhn fallido → 400
      out.luhnFail = (
        await call('/payment-methods', { method: 'POST', body: JSON.stringify({ card_number: '4242424242424241', expiry: '12/29', cvv: '123', holder: 'Ana Perez' }) }, out.token1)
      ).status;
      // marca desconocida → 400
      out.badBrand = (
        await call('/payment-methods', { method: 'POST', body: JSON.stringify({ card_number: '9999999999999995', expiry: '12/29', cvv: '123', holder: 'Ana Perez' }) }, out.token1)
      ).status;
      // vencida → 400
      out.expired = (
        await call('/payment-methods', { method: 'POST', body: JSON.stringify({ card_number: '4242424242424242', expiry: '12/20', cvv: '123', holder: 'Ana Perez' }) }, out.token1)
      ).status;
      // titular corto → 400
      out.shortHolder = (
        await call('/payment-methods', { method: 'POST', body: JSON.stringify({ card_number: '4242424242424242', expiry: '12/29', cvv: '123', holder: 'An' }) }, out.token1)
      ).status;

      // listado propio → 1
      const list1 = await call('/payment-methods', {}, out.token1);
      out.list1Count = Array.isArray(list1.body) ? list1.body.length : -1;
      out.list1Body = JSON.stringify(list1.body).slice(0, 300);

      // aislamiento por usuario: cuenta 2 no ve la tarjeta de la cuenta 1
      const list2 = await call('/payment-methods', {}, out.token2);
      out.list2Count = Array.isArray(list2.body) ? list2.body.length : -1;
    }
    return out;
  }, { api, acc1, acc2 });

  t('registro de cuenta desechable #1', apiPhase.reg1 === 201, `status=${apiPhase.reg1}`);
  t('POST /payment-methods sin token → 401', apiPhase.noToken === 401, `status=${apiPhase.noToken}`);
  t('alta de tarjeta válida (Visa 4242)', apiPhase.addOk === 201 || apiPhase.addOk === 200, `status=${apiPhase.addOk} ${apiPhase.addBody}`);
  t('respuesta contiene marca+last4 y NO el PAN/CVV', apiPhase.addBody.includes('"brand":"visa"') && apiPhase.addBody.includes('"last4":"4242"') && !apiPhase.hasFullNumber && !apiPhase.hasCvv, apiPhase.addBody);
  t('Luhn inválido → 400', apiPhase.luhnFail === 400, `status=${apiPhase.luhnFail}`);
  t('marca desconocida → 400', apiPhase.badBrand === 400, `status=${apiPhase.badBrand}`);
  t('tarjeta vencida → 400', apiPhase.expired === 400, `status=${apiPhase.expired}`);
  t('titular corto → 400', apiPhase.shortHolder === 400, `status=${apiPhase.shortHolder}`);
  t('GET lista propio → 1 tarjeta', apiPhase.list1Count === 1, `count=${apiPhase.list1Count} ${apiPhase.list1Body}`);
  t('GET lista de otro usuario → 0 (aislamiento)', apiPhase.list2Count === 0, `count=${apiPhase.list2Count}`);

  // ============ FASE UI (Configuración de Daniel) ============
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  await loginQuick(page, sleep);
  await sleep(5000);
  await page.goto(base + '/settings', { waitUntil: 'domcontentloaded' });
  await sleep(3000);

  const card = page.locator('[data-testid="payment-methods-card"]');
  t('tarjeta "Métodos de pago" visible', (await card.count()) > 0 && (await card.first().isVisible()));
  const cardText = await card.innerText().catch(() => '');
  t('texto modo demo + últimos 4 dígitos', /demostración/i.test(cardText) && /últimos 4/i.test(cardText), cardText.slice(0, 160));

  // limpiar residuos de corridas anteriores (el storage de tarjetas persiste)
  for (let i = 0; i < 5 && (await page.locator('[data-testid="payment-method-delete"]').count()) > 0; i++) {
    await page.locator('[data-testid="payment-method-delete"]').first().click().catch(() => {});
    await sleep(2000);
  }

  await page.locator('[data-testid="payment-add-toggle"]').click().catch(() => {});
  await sleep(600);
  const form = page.locator('[data-testid="setcard-form"]');
  t('formulario de tarjeta abre', (await form.count()) > 0, `form=${await form.count()}`);

  // validación en tiempo real: número válido → mensaje ✓ VISA
  await page.locator('[data-testid="setcard-number-input"]').fill('4242 4242 4242 4242').catch(() => {});
  await page.locator('[data-testid="setcard-expiry-input"]').click().catch(() => {});
  await sleep(400);
  const msgs = await page.locator('[data-testid="card-field-message"]').allInnerTexts().catch(() => []);
  t('validación en tiempo real del número', msgs.some((m) => /VISA/i.test(m) && !/inválid/i.test(m)), msgs.join(' | ').slice(0, 200));

  // completar y guardar
  await page.locator('[data-testid="setcard-expiry-input"]').fill('12/29').catch(() => {});
  await page.locator('[data-testid="setcard-cvv-input"]').fill('123').catch(() => {});
  await page.locator('[data-testid="setcard-holder-input"]').fill('Daniel Rapido').catch(() => {});
  await sleep(300);
  await page.locator('[data-testid="setcard-form-submit"]').click().catch(() => {});
  await sleep(4000);

  const items = page.locator('[data-testid="payment-method-item"]');
  const itemCount = await items.count();
  t('la tarjeta aparece en la lista (UI)', itemCount > 0, `items=${itemCount}`);
  const itemText = itemCount > 0 ? await items.first().innerText().catch(() => '') : '';
  t('lista muestra marca y últimos 4 dígitos', /visa/i.test(itemText) && /4242/.test(itemText), itemText.slice(0, 120));

  // eliminarla vía UI (espera a que desaparezca; si queda alguno, falla)
  await page.locator('[data-testid="payment-method-delete"]').first().click().catch(() => {});
  await page
    .locator('[data-testid="payment-method-item"]')
    .first()
    .waitFor({ state: 'detached', timeout: 15000 })
    .catch(() => {});
  const afterDelete = await page.locator('[data-testid="payment-method-item"]').count();
  t('eliminar vía UI vacía la lista', afterDelete === 0, `items=${afterDelete}`);

  // ============ LIMPIEZA: borrar ambas cuentas desechables ============
  const cleanup = await page.evaluate(async ({ api, acc1, acc2 }) => {
    const login = async (acc) => {
      const r = await fetch(api + '/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: acc.email, password: acc.password }),
      });
      const j = await r.json().catch(() => ({}));
      return j.access_token || null;
    };
    const del = async (token) => {
      const r = await fetch(api + '/auth/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ password: acc1.password }),
      });
      return r.status;
    };
    const t1 = await login(acc1);
    const t2 = await login(acc2);
    return { d1: t1 ? await del(t1) : -1, d2: t2 ? await del(t2) : -1 };
  }, { api, acc1, acc2 });
  t('limpieza: cuentas desechables eliminadas', cleanup.d1 === 200 && cleanup.d2 === 200, JSON.stringify(cleanup));

  t('sin pageerror', errors.length === 0, errors.join(' | '));

  console.log('PROD_PAYMENT ' + JSON.stringify(out, null, 2));
  return out;
}
