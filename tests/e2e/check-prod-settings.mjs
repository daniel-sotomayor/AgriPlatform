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
  const acc = { email: `settest-${stamp}@example.com`, password: 'Config.12345', full_name: 'Config Test' };

  // La fase API corre dentro de la página: hay que navegar antes (desde
  // about:blank el fetch sale con Origin: null y CORS lo bloquea).
  await page.goto(base + '/no-existe-404', { waitUntil: 'domcontentloaded' });

  // ============ FASE API: PATCH /auth/profile ============
  const apiPhase = await page.evaluate(async ({ api, acc }) => {
    const out = {};
    const call = async (path, opts = {}, token = null) => {
      try {
        const r = await fetch(api + path, {
          ...opts,
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: 'Bearer ' + token } : {}),
          },
        });
        let body = null;
        try {
          body = await r.json();
        } catch {}
        return { status: r.status, body };
      } catch (e) {
        return { status: -1, body: String(e) };
      }
    };

    const reg = await call('/auth/register', { method: 'POST', body: JSON.stringify(acc) });
    out.reg = reg.status;
    out.token = reg.body?.access_token || null;

    // el perfil inicial trae nombre y teléfono (null por defecto)
    const prof0 = await call('/auth/profile', {}, out.token);
    out.profileHasName = prof0.body?.full_name === acc.full_name;
    out.profilePhoneInicial = prof0.body?.phone;

    // PATCH válido (normaliza espacios/guiones)
    const p1 = await call(
      '/auth/profile',
      { method: 'PATCH', body: JSON.stringify({ full_name: 'Config Editado', phone: '+57 (300) 111-2233' }) },
      out.token,
    );
    out.patchStatus = p1.status;
    out.patchPhone = p1.body?.phone ?? null;
    out.patchName = p1.body?.full_name ?? null;

    // persistencia tras un login nuevo
    const login = await call('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: acc.email, password: acc.password }),
    });
    out.loginPhone = login.body?.user?.phone ?? null;
    out.loginName = login.body?.user?.full_name ?? null;

    // teléfono inválido → 400 (DTO)
    out.patchInvalido = (
      await call('/auth/profile', { method: 'PATCH', body: JSON.stringify({ phone: 'no-es-telefono' }) }, out.token)
    ).status;
    // sin token → 401
    out.patchNoToken = (
      await call('/auth/profile', { method: 'PATCH', body: JSON.stringify({ phone: '+573001112233' }) })
    ).status;
    // teléfono vacío → lo elimina
    const p2 = await call('/auth/profile', { method: 'PATCH', body: JSON.stringify({ phone: '' }) }, out.token);
    out.phoneVacio = p2.body?.phone === null ? 'null' : String(p2.body?.phone);
    // lo volvemos a poner para la fase UI
    await call('/auth/profile', { method: 'PATCH', body: JSON.stringify({ phone: '+573005554433' }) }, out.token);

    return out;
  }, { api, acc });

  t('registro de cuenta desechable', apiPhase.reg === 201, `status=${apiPhase.reg}`);
  t('GET /auth/profile expone nombre', apiPhase.profileHasName === true, `phoneInicial=${apiPhase.profilePhoneInicial}`);
  t('PATCH /auth/profile normaliza teléfono', apiPhase.patchStatus === 200 && apiPhase.patchPhone === '+573001112233', `status=${apiPhase.patchStatus} phone=${apiPhase.patchPhone}`);
  t('PATCH actualiza el nombre', apiPhase.patchName === 'Config Editado', `name=${apiPhase.patchName}`);
  t('login posterior refleja teléfono y nombre', apiPhase.loginPhone === '+573001112233' && apiPhase.loginName === 'Config Editado', `phone=${apiPhase.loginPhone} name=${apiPhase.loginName}`);
  t('teléfono inválido → 400', apiPhase.patchInvalido === 400, `status=${apiPhase.patchInvalido}`);
  t('PATCH sin token → 401', apiPhase.patchNoToken === 401, `status=${apiPhase.patchNoToken}`);
  t('teléfono vacío → null (eliminado)', apiPhase.phoneVacio === 'null', `phone=${apiPhase.phoneVacio}`);

  // ============ FASE UI: Configuración con la cuenta desechable ============
  await page.goto(base + '/no-existe-404', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  await page.fill('input[placeholder="tu@correo.com"]', acc.email).catch(() => {});
  await page.fill('input[placeholder="••••••••"]', acc.password).catch(() => {});
  await page.click('button:has-text("Iniciar Sesión")').catch(() => {});
  await sleep(6000);
  await page.goto(base + '/settings', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="personal-info-card"]', { timeout: 20000 });

  const phoneVal = await page.locator('[data-testid="settings-phone-input"]').inputValue().catch(() => '');
  t('teléfono del usuario visible en Información Personal', phoneVal === '+573005554433', `phone=[${phoneVal}]`);

  const nameVal = await page.locator('input[placeholder="Tu nombre completo"]').inputValue().catch(() => '');
  t('nombre visible', nameVal === 'Config Editado', `name=[${nameVal}]`);

  const roleLabels = await page.locator('label:has-text("Rol")').count();
  t('campo Rol eliminado', roleLabels === 0, `roleLabels=${roleLabels}`);

  const emailReadOnly = await page.locator('[data-testid="settings-email-input"]').getAttribute('readonly').catch(() => null);
  t('correo solo lectura', emailReadOnly !== null, `readonly=${emailReadOnly}`);

  const passHidden = (await page.locator('[data-testid="password-form"]').count()) === 0;
  t('contraseña oculta al entrar', passHidden);

  await page.locator('[data-testid="password-toggle"]').click().catch(() => {});
  await sleep(600);
  const passVisible = (await page.locator('[data-testid="password-form"]').count()) > 0;
  t('toggle despliega el formulario de contraseña', passVisible);

  await page.screenshot({ path: 'C:/Users/ADMINI~1/AppData/Local/Temp/opencode/prod-settings-info.png' }).catch(() => {});

  // editar teléfono desde la UI y guardar
  await page.locator('[data-testid="settings-phone-input"]').fill('+57 300 999 8877').catch(() => {});
  await page.locator('button:has-text("Guardar Cambios")').click().catch(() => {});
  let toast = '';
  for (let i = 0; i < 8; i++) {
    await sleep(1000);
    toast = await page
      .evaluate(() =>
        Array.from(document.querySelectorAll('[role="status"],[role="alert"]')).map((x) => x.textContent).join('|'),
      )
      .catch(() => '');
    if (/guardad/i.test(toast)) break;
  }
  t('guardar cambió la configuración (toast)', /guardad/i.test(toast), `toast=[${toast}]`);

  const phoneAfter = await page.evaluate(async ({ api, acc }) => {
    const r = await fetch(api + '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: acc.email, password: acc.password }),
    });
    const j = await r.json().catch(() => ({}));
    const tok = j.access_token;
    const p = await fetch(api + '/auth/profile', { headers: { Authorization: 'Bearer ' + tok } });
    const pj = await p.json().catch(() => ({}));
    return pj.phone ?? null;
  }, { api, acc });
  t('teléfono guardado desde la UI persiste en el backend', phoneAfter === '+573009998877', `phone=${phoneAfter}`);
  await page.screenshot({ path: 'C:/Users/ADMINI~1/AppData/Local/Temp/opencode/prod-settings-saved.png' }).catch(() => {});

  // ============ LIMPIEZA ============
  const cleanup = await page.evaluate(async ({ api, acc }) => {
    const login = await fetch(api + '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: acc.email, password: acc.password }),
    });
    const j = await login.json().catch(() => ({}));
    if (!j.access_token) return -1;
    const del = await fetch(api + '/auth/account', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + j.access_token },
      body: JSON.stringify({ password: acc.password }),
    });
    return del.status;
  }, { api, acc });
  t('limpieza: cuenta desechable eliminada', cleanup === 200, `status=${cleanup}`);

  t('sin pageerror', errors.length === 0, errors.join(' | '));

  console.log('PROD_SETTINGS ' + JSON.stringify(out, null, 2));
  return out;
}
