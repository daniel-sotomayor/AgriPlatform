export default async function run(page) {
  const out = [];
  const responses = [];
  page.on('response', (r) => {
    const u = r.url();
    if (u.includes('forecast') || u.includes('agriplatform-forecast')) responses.push(r.status() + ' ' + u.slice(0, 140));
  });
  page.on('requestfailed', (r) => {
    const u = r.url();
    if (u.includes('forecast')) responses.push('FAILED ' + (r.failure()?.errorText || '') + ' ' + u.slice(0, 140));
  });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const BASE = 'https://agriplatform-web.onrender.com';
  await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded' });
  await sleep(2000);
  await page.getByRole('button', { name: 'Daniel (Agricultor)' }).click();
  await sleep(5000);
  await page.goto(BASE + '/analytics', { waitUntil: 'domcontentloaded' });
  await sleep(3000);
  const at3 = await page.locator('[data-testid="forecast-loading"]').count();
  await sleep(30000);
  const src = await page.locator('[data-testid="forecast-source"]').count();
  const off = await page.locator('[data-testid="forecast-offline"]').count();
  const load = await page.locator('[data-testid="forecast-loading"]').count();
  const spi = await page.locator('[data-testid="forecast-spi"]').innerText().catch(() => 'N/A');
  out.push({ name: 'loading@3s', ok: true, info: String(at3) });
  out.push({ name: 'source/offline/loading@33s', ok: true, info: `${src}/${off}/${load}` });
  out.push({ name: 'spi', ok: true, info: spi.replace(/\n/g, ' | ').slice(0, 120) });
  console.log('RESP ' + JSON.stringify(responses, null, 2));
  console.log('DBG ' + JSON.stringify(out, null, 2));
  return out;
}
