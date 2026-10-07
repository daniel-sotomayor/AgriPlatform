import { loginQuick, qaCreds } from './_creds.mjs';

export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const base = 'https://agriplatform-web.onrender.com';
  const api = 'https://agriplatform-api.onrender.com/api/v1';
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));

  // 1. Login rápido y abrir Configuración
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  await loginQuick(page, sleep);
  await sleep(5000);
  await page.goto(base + '/settings', { waitUntil: 'domcontentloaded' });
  await sleep(3000);

  // 2. Zona de peligro renderiza
  const card = page.locator('[data-testid="delete-account-card"]');
  t('tarjeta "Zona de Peligro" visible', (await card.count()) > 0 && (await card.first().isVisible()));
  const cardText = await card.innerText().catch(() => '');
  t('texto de advertencia y botón', /no se puede deshacer/i.test(cardText) && /Eliminar mi cuenta/.test(cardText));
  const submit = await page.locator('[data-testid="delete-account-submit"]').count();
  t('botón eliminar presente', submit > 0, `submit=${submit}`);

  // 3. Cuenta con contraseña local → pide contraseña (Daniel tiene clave)
  const pwdField = await page.locator('[data-testid="delete-account-password"]').count();
  const confirmField = await page.locator('[data-testid="delete-account-confirm"]').count();
  t('Daniel ve campo de contraseña (no ELIMINAR)', pwdField > 0 && confirmField === 0, `pwd=${pwdField} confirm=${confirmField}`);

  // 4. API: /auth/profile expone has_password (cuenta QA de producción)
  const creds = qaCreds();
  const login = await page.evaluate(async ({ api, creds }) => {
    try {
      const r = await fetch(api + '/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(creds),
      });
      const j = await r.json();
      return { status: r.status, token: j.access_token || null, user: j.user || null };
    } catch (e) {
      return { status: -1, token: null, user: null };
    }
  }, { api, creds });
  t('login API cuenta QA OK y has_password=true', login.status < 300 && login.user && login.user.has_password === true, JSON.stringify({ s: login.status, hp: login.user?.has_password }));

  // 5. API: DELETE /auth/account sin token → 401
  const rNoToken = await page.evaluate(async (api) => {
    try {
      const r = await fetch(api + '/auth/account', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
      return r.status;
    } catch (e) {
      return -1;
    }
  }, api);
  t('DELETE /auth/account sin token → 401', rNoToken === 401, `status=${rNoToken}`);

  if (login.token) {
    // 6. API: con token pero sin contraseña → 400 (cuenta con contraseña)
    const rNoPwd = await page.evaluate(async ({ api, token }) => {
      try {
        const r = await fetch(api + '/auth/account', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
          body: JSON.stringify({}),
        });
        return { status: r.status, body: (await r.text()).slice(0, 160) };
      } catch (e) {
        return { status: -1, body: String(e) };
      }
    }, { api, token: login.token });
    t('DELETE con token pero sin contraseña → 400', rNoPwd.status === 400 && /contraseña/i.test(rNoPwd.body), `${rNoPwd.status} ${rNoPwd.body}`);

    // 7. API: contraseña incorrecta → 401 (y la cuenta NO se borra)
    const rBadPwd = await page.evaluate(async ({ api, token }) => {
      try {
        const r = await fetch(api + '/auth/account', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
          body: JSON.stringify({ password: 'clave-incorrecta-xyz' }),
        });
        return { status: r.status, body: (await r.text()).slice(0, 160) };
      } catch (e) {
        return { status: -1, body: String(e) };
      }
    }, { api, token: login.token });
    t('DELETE con contraseña incorrecta → 401', rBadPwd.status === 401, `${rBadPwd.status} ${rBadPwd.body}`);

    // 8. La cuenta de Daniel sigue viva
    const rStill = await page.evaluate(async ({ api, token }) => {
      try {
        const r = await fetch(api + '/auth/profile', { headers: { Authorization: 'Bearer ' + token } });
        return { status: r.status, body: (await r.text()).slice(0, 160) };
      } catch (e) {
        return { status: -1, body: String(e) };
      }
    }, { api, token: login.token });
    t('cuenta QA intacta tras intentos fallidos', rStill.status === 200 && rStill.body.includes(creds.email), `${rStill.status}`);
  } else {
    t('login API cuenta QA OK y has_password=true', false, `login status=${login.status}`);
  }

  t('sin pageerror', errors.length === 0, errors.join(' | '));

  console.log('PROD_ACCOUNT ' + JSON.stringify(out, null, 2));
  return out;
}
