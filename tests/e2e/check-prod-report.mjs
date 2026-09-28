export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const base = 'https://agriplatform-web.onrender.com';
  const errors = [];
  const apiLog = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  page.on('response', (res) => {
    const u = res.url();
    if (u.includes('agriplatform-api') || u.includes('/parcels')) {
      apiLog.push(`${res.status()} ${u.replace(base, '').slice(0, 90)}`);
    }
  });

  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  await page.getByRole('button', { name: 'Daniel (Agricultor)' }).click().catch(() => {});
  await sleep(5000);
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  await sleep(4000);

  try {
    const promise = page.waitForEvent('download', { timeout: 240000 }).catch(() => null);
    await page.locator('[data-testid="export-full-report"]').first().click();

    let dl = null;
    let bodyText = '';
    const poller = (async () => {
      for (let i = 0; i < 118; i++) {
        await sleep(2000);
        bodyText = await page.evaluate(() => document.body.innerText).catch(() => '');
        if (/Informe descargado|No pude cargar|No hay datos|Sin datos para el informe/i.test(bodyText)) {
          break;
        }
      }
      return null;
    })();
    const result = await Promise.race([promise.then((d) => ({ d })), poller]);
    if (result && result.d) {
      const name = result.d.suggestedFilename();
      t('informe completo PDF (prod)', name.startsWith('informe-completo-') && name.endsWith('.pdf'), name);
    } else {
      const m = bodyText.match(/(Informe descargado[^\n]*|No pude cargar[^\n]*|No hay datos[^\n]*|Sin datos para el informe[^\n]*|Preparando su informe[^\n]*)/);
      t('informe completo PDF (prod)', false, `sin descarga; visto=[${m ? m[1] : bodyText.slice(0, 200).replace(/\n/g, ' / ')}]`);
    }
  } catch (e) {
    t('informe completo PDF (prod)', false, String(e).slice(0, 140));
  }

  t('gateway /parcels responde', apiLog.some((l) => l.includes('/parcels')), apiLog.slice(0, 6).join(' | '));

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
