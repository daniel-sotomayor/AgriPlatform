export default async function run(page) {
  const failed = [];
  page.on('requestfailed', (r) => failed.push(r.url() + ' :: ' + (r.failure()?.errorText || '')));
  page.on('response', (r) => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url()); });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await page.goto('http://localhost:5173/login', { waitUntil: 'domcontentloaded' });
  await sleep(1500);
  await page.getByRole('button', { name: 'Daniel (Agricultor)' }).click();
  await sleep(3000);
  await page.goto('http://localhost:5173/crop-health', { waitUntil: 'domcontentloaded' });
  await sleep(12000);
  const pct = await page.locator('[data-testid="sm-pct"]').innerText().catch(() => 'N/A');
  const trend = await page.locator('[data-testid="reservoir-trend"]').innerText().catch(() => 'N/A');
  const max = await page.locator('[data-testid="runoff-max"]').innerText().catch(() => 'N/A');
  console.log('DEBUG ' + JSON.stringify({ pct, trend, max, failed }, null, 2));
  return [{ name: 'debug', ok: true, info: pct }];
}
