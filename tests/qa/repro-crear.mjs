export default async function run(page, ui) {
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + String(e).slice(0, 400)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text().slice(0, 300)); });

  const base = page.url().replace(/\/(login|parcels).*$/, '');
  // login
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  await page.fill('input[type="email"]', 'daniel@agriplatform.com');
  await page.fill('input[type="password"]', 'Daniel.123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(5000);

  // ir a parcelas
  await page.goto(base + '/parcels', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  const before = {
    url: page.url(),
    bodyChars: await page.evaluate(() => document.body.innerText.length),
    canvas: await page.locator('canvas').count(),
  };

  // pulsar Crear/Nueva Parcela
  const btn = page.getByRole('button', { name: /Nueva Parcela|Crear Parcela/ }).first();
  const btnCount = await btn.count();
  if (btnCount > 0) await btn.click({ timeout: 8000 }).catch((e) => errors.push('CLICK: ' + e.message.slice(0, 200)));
  await page.waitForTimeout(5000);

  const after = {
    clicked: btnCount > 0,
    url: page.url(),
    bodyChars: await page.evaluate(() => document.body.innerText.length),
    canvas: await page.locator('canvas').count(),
    htmlChars: await page.evaluate(() => document.documentElement.outerHTML.length),
    snippet: (await page.evaluate(() => document.body.innerText)).slice(0, 400),
    dialog: await page.locator('[role="dialog"], .modal, [class*="fixed inset-0"]').count(),
  };
  return { base, before, after, errors: errors.slice(0, 15) };
}
