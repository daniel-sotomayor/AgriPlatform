export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const grabDownload = async (selector, timeout = 20000) => {
    try {
      const promise = page.waitForEvent('download', { timeout });
      await page.locator(selector).first().click();
      const dl = await promise;
      return dl.suggestedFilename();
    } catch (e) {
      return null;
    }
  };

  await page.goto('http://localhost:5173/login', { waitUntil: 'domcontentloaded' });
  await sleep(1500);
  await page.getByRole('button', { name: 'Daniel (Agricultor)' }).click();
  await sleep(3000);

  await page.goto('http://localhost:5173/parcels', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  const csvName = await grabDownload('[data-testid="export-csv"]');
  t('parcelas CSV descarga', !!csvName && csvName.endsWith('.csv'), csvName || 'sin descarga');
  const gjName = await grabDownload('[data-testid="export-geojson"]');
  t('parcelas GeoJSON descarga', !!gjName && gjName.endsWith('.geojson'), gjName || 'sin descarga');

  const link = page.locator('a[href^="/parcels/"]').first();
  await link.click();
  await sleep(4000);
  const pdfName = await grabDownload('[data-testid="export-pdf"]', 25000);
  t('ficha PDF descarga', !!pdfName && pdfName.endsWith('.pdf'), pdfName || 'sin descarga');
  const csvD = await grabDownload('[data-testid="export-csv-detail"]');
  t('detalle CSV descarga', !!csvD && csvD.endsWith('.csv'), csvD || 'sin descarga');

  await page.goto('http://localhost:5173/analytics', { waitUntil: 'domcontentloaded' });
  try {
    await page.waitForSelector('[data-testid="stats-source"], [data-testid="stats-offline"]', {
      timeout: 30000,
    });
  } catch {}
  const anaName = await grabDownload('[data-testid="export-analytics-csv"]');
  t('análisis CSV descarga', !!anaName && anaName.endsWith('.csv'), anaName || 'sin descarga');

  await page.goto('http://localhost:5173/alerts', { waitUntil: 'domcontentloaded' });
  await sleep(4000);
  const btn = await page.locator('[data-testid="export-alerts-csv"]').count();
  if (btn > 0) {
    const alName = await grabDownload('[data-testid="export-alerts-csv"]');
    t('alertas CSV descarga', !!alName && alName.endsWith('.csv'), alName || 'sin descarga');
  } else {
    t('botón alertas visible (si hay alertas)', false, 'sin alertas/botón');
  }

  console.log('EXPORT_CHECK ' + JSON.stringify(out, null, 2));
  return out;
}
