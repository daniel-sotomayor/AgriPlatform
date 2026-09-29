export default async function run(page, ui) {
  const errors = [];
  const failed = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + String(e).slice(0, 500)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text().slice(0, 400)); });
  page.on('requestfailed', (r) => failed.push(r.url().slice(0, 140) + ' :: ' + (r.failure()?.errorText || '')));
  page.on('response', (r) => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url().slice(0, 140)); });

  const base = new URL(page.url()).origin; // http://localhost:5173
  const out = { base, steps: [] };

  // 1) sesión fresca → login → /parcels
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  await page.fill('input[type="email"]', 'daniel@agriplatform.com');
  await page.fill('input[type="password"]', 'Daniel.123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(5000);
  out.steps.push({
    tras_login: { url: page.url(), bodyChars: await page.evaluate(() => document.body.innerText.length) },
  });

  await page.goto(base + '/parcels', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3500);
  out.steps.push({
    parcels_fresh: {
      url: page.url(),
      bodyChars: await page.evaluate(() => document.body.innerText.length),
      snippet: (await page.evaluate(() => document.body.innerText)).slice(0, 200),
      errCount: errors.length,
    },
  });

  // 2) sesión VIEJA simulada (token de antes + user mock) → /parcels
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    localStorage.setItem('token', 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyLWV4dHJhLW1vY2sifQ.firma-vieja');
    localStorage.setItem('user', JSON.stringify({ id: '12345', email: 'daniel@agriplatform.com', role: 'farmer', full_name: 'Daniel' }));
  });
  await page.goto(base + '/parcels', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);
  out.steps.push({
    parcels_stale_token: {
      url: page.url(),
      bodyChars: await page.evaluate(() => document.body.innerText.length),
      snippet: (await page.evaluate(() => document.body.innerText)).slice(0, 200),
    },
  });

  out.errors = errors.slice(0, 20);
  out.failed = failed.slice(0, 20);
  return out;
}
