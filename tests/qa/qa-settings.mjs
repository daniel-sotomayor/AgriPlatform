const BASE = 'http://localhost:5173';
const SHOT = 'C:/Users/ADMINI~1/AppData/Local/Temp/opencode';

export default async function run(page) {
  const out = [];
  const pageErrors = [];
  const patchBodies = [];
  const done = (n, ok, i = '') => out.push({ name: n, ok: !!ok, info: String(i).slice(0, 220) });

  page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 160)));
  await page.setViewportSize({ width: 1280, height: 1400 });
  await page.route('**://fonts.googleapis.com/**', (r) => r.abort());

  await page.route('**/api/v1/**', async (route) => {
    const url = route.request().url();
    const json = (status, body) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (url.includes('/auth/profile')) {
      if (route.request().method() === 'PATCH') {
        patchBodies.push(route.request().postDataJSON());
        const b = route.request().postDataJSON() || {};
        return json(200, {
          id: 'u1',
          email: 'qa@x.com',
          full_name: b.full_name ?? 'QA Settings',
          role: 'farmer',
          phone: b.phone ?? null,
          plan: 'pro',
          has_password: true,
        });
      }
      return json(200, {
        id: 'u1',
        email: 'qa@x.com',
        full_name: 'QA Settings',
        role: 'farmer',
        phone: '+573001234567',
        plan: 'pro',
        has_password: true,
      });
    }
    if (url.includes('/payment-methods')) return json(200, []);
    return json(200, []);
  });

  // sesión falsa
  await page.goto(BASE + '/no-existe-404', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    localStorage.setItem('token', 'fake-token');
    localStorage.setItem(
      'user',
      JSON.stringify({
        id: 'u1',
        email: 'qa@x.com',
        full_name: 'QA Settings',
        role: 'farmer',
        phone: '+573001234567',
        plan: 'pro',
        has_password: true,
      }),
    );
    localStorage.removeItem('userSettings');
  });

  await page.goto(BASE + '/settings', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="personal-info-card"]', { timeout: 20000 });

  // 1) teléfono precargado desde el perfil
  const phoneVal = await page.locator('[data-testid="settings-phone-input"]').inputValue().catch(() => '');
  done('teléfono precargado desde el perfil', phoneVal === '+573001234567', `phone=[${phoneVal}]`);

  // 2) sin campo de rol
  const roleLabel = await page.locator('label:has-text("Rol")').count();
  done('campo Rol eliminado', roleLabel === 0, `roleLabels=${roleLabel}`);

  // 3) contraseña oculta al entrar
  const formHidden = (await page.locator('[data-testid="password-form"]').count()) === 0;
  done('formulario de contraseña oculto al entrar', formHidden);

  // 4) se despliega al pulsar
  await page.locator('[data-testid="password-toggle"]').click();
  await page.waitForSelector('[data-testid="password-form"]', { timeout: 5000 });
  done('toggle despliega el formulario', true);

  // 5) se vuelve a ocultar
  await page.locator('[data-testid="password-toggle"]').click();
  await page.waitForTimeout(300);
  const closedAgain = (await page.locator('[data-testid="password-form"]').count()) === 0;
  done('toggle oculta de nuevo', closedAgain);

  // 6) email solo lectura
  const emailReadOnly = await page
    .locator('[data-testid="settings-email-input"]')
    .getAttribute('readonly')
    .catch(() => null);
  done('email solo lectura', emailReadOnly !== null, `readonly=${emailReadOnly}`);

  await page.screenshot({ path: `${SHOT}/qa-settings-info.png` });

  // 7) editar teléfono y guardar → PATCH /auth/profile
  await page.locator('[data-testid="settings-phone-input"]').fill('+57 300 765 4321');
  await page.locator('button:has-text("Guardar Cambios")').click();
  await page.waitForTimeout(2500);
  const patched = patchBodies.find((b) => b && typeof b.phone === 'string' && b.phone.includes('300'));
  done('guardar envía PATCH /auth/profile con el teléfono', Boolean(patched), JSON.stringify(patchBodies));
  const toastOk = await page.evaluate(() =>
    Array.from(document.querySelectorAll('[role="status"],[role="alert"]')).map((x) => x.textContent).join('|'),
  );
  done('toast "Configuración guardada"', /guardada/i.test(toastOk), `toast=[${toastOk}]`);
  await page.screenshot({ path: `${SHOT}/qa-settings-saved.png` });

  done('sin pageerror', pageErrors.length === 0, pageErrors.join(' | '));
  return out;
}
