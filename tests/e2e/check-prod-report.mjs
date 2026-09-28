export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const base = 'https://agriplatform-web.onrender.com';
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));

  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  await page.getByRole('button', { name: 'Daniel (Agricultor)' }).click().catch(() => {});
  await sleep(5000);
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  await sleep(4000);

  try {
    const promise = page.waitForEvent('download', { timeout: 160000 });
    await page.locator('[data-testid="export-full-report"]').first().click();

    const seen = [];
    let dl = null;
    let terminal = '';
    const poller = (async () => {
      for (let i = 0; i < 78; i++) {
        await sleep(2000);
        const txt = await page.evaluate(() => document.body.innerText).catch(() => '');
        const m = txt.match(/(Informe descargado[^\n]*|No hay datos[^\n]*|generar el informe[^\n]*)/);
        if (m && !seen.includes(m[1])) {
          seen.push(m[1]);
          if (!m[1].includes('Preparando')) terminal = m[1];
        }
        if (terminal) break;
      }
      return null;
    })();
    const result = await Promise.race([promise.then((d) => ({ d })), poller]);
    if (result && result.d) {
      const name = result.d.suggestedFilename();
      t('informe completo PDF (prod)', name.startsWith('informe-completo-') && name.endsWith('.pdf'), name);
    } else {
      t('informe completo PDF (prod)', false, `sin descarga; toasts=[${seen.join(' | ')}]`);
    }
  } catch (e) {
    t('informe completo PDF (prod)', false, String(e).slice(0, 140));
  }

  const title = await page.title().catch(() => '');
  t('title SEO (prod)', title.includes('AgriPlatform'), title);
  const desc = await page
    .locator('meta[name="description"]')
    .getAttribute('content')
    .catch(() => null);
  t('meta description (prod)', !!desc && desc.length > 100, (desc || '').slice(0, 90));
  const og = await page
    .locator('meta[property="og:image"]')
    .getAttribute('content')
    .catch(() => null);
  t('og:image (prod)', !!og && og.includes('og-image.png'), og || '');
  const ld = await page.locator('script[type="application/ld+json"]').count();
  t('JSON-LD SoftwareApplication (prod)', ld > 0, `${ld} scripts`);
  t('sin pageerror', errors.length === 0, errors.join(' | '));

  console.log('PROD_REPORT ' + JSON.stringify(out, null, 2));
  return out;
}
