export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const BASE = 'http://localhost:5173';

  await page.goto(BASE + '/privacy', { waitUntil: 'domcontentloaded' });
  await sleep(1500);
  const h1 = await page.locator('h1').first().innerText().catch(() => '');
  t('política accesible sin sesión', h1.includes('privacidad'), h1.slice(0, 60));
  const body = (await page.locator('main').innerText().catch(() => '')).toLowerCase();
  t('secciones de la política', body.includes('derechos') && body.includes('portabilidad'), '');
  t('nota legal pendiente de revisión', body.includes('revisión') || body.includes('asesoría legal'), '');
  t('derecho de exportación descrito', body.includes('descargar mis datos'), '');

  await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded' });
  await sleep(1500);
  const banner = page.locator('[data-testid="cookie-banner"]');
  t('banner de cookies visible (sin consentimiento)', (await banner.count()) > 0, await banner.count());
  await page.locator('[data-testid="cookie-accept"]').first().click().catch(() => {});
  await sleep(800);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await sleep(1500);
  t('banner no vuelve tras aceptar', (await page.locator('[data-testid="cookie-banner"]').count()) === 0, '');

  await page.getByRole('button', { name: 'Daniel (Agricultor)' }).click().catch(() => {});
  await sleep(3500);
  await page.goto(BASE + '/profile', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  const btn = page.locator('[data-testid="export-my-data"]');
  t('botón "Descargar mis datos" en perfil', (await btn.count()) > 0, '');

  const dlPromise = page.waitForEvent('download', { timeout: 30000 }).catch(() => null);
  await btn.first().click({ timeout: 12000 }).catch(() => {});
  const dl = await dlPromise;
  const fname = dl ? dl.suggestedFilename() : null;
  t('export de datos descarga JSON', !!fname && fname.endsWith('.json'), fname || 'sin descarga');

  if (dl) {
    const path = await dl.path();
    const fs = await import('node:fs');
    const raw = fs.readFileSync(path, 'utf8');
    let data = null;
    try {
      data = JSON.parse(raw);
    } catch {}
    t('JSON válido con formato v1', !!data && data.format === 'agriplatform-datos-personales-v1', data?.format || 'inválido');
    t('incluye usuario y parcelas', !!data && !!data.user?.email && Array.isArray(data.parcels), `email=${data?.user?.email} parcels=${data?.parcels?.length}`);
    t('sin password_hash en el JSON', !raw.includes('password_hash'), '');
    t('sin contraseña en claro', !raw.includes('Daniel.123'), '');
  }

  console.log('LEGAL_CHECK ' + JSON.stringify(out, null, 2));
  return out;
}
