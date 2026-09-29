export default async function run(page, ui) {
  const errors = [];
  const failed = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + String(e).slice(0, 400)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text().slice(0, 300)); });
  page.on('requestfailed', (r) => failed.push(r.url().slice(0, 140) + ' :: ' + (r.failure()?.errorText || '')));

  const base = 'https://agriplatform-web.onrender.com';
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  await page.fill('input[type="email"]', 'daniel@agriplatform.com');
  await page.fill('input[type="password"]', 'Daniel.123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(6000);
  await page.goto(base + '/parcels', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);

  await page.getByRole('button', { name: /Nueva Parcela|Crear Parcela/ }).first().click({ timeout: 10000 });
  await page.waitForTimeout(6000);
  await page.screenshot({ path: 'C:/Users/Administrador/AppData/Local/Temp/opencode/modal-prod.png' });

  // dibujar 4 puntos
  const box = await page.locator('canvas').first().boundingBox();
  const draw = { canvasBox: box };
  if (box) {
    for (const [fx, fy] of [[0.3, 0.3], [0.65, 0.3], [0.65, 0.7], [0.3, 0.7]]) {
      await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
      await page.waitForTimeout(600);
    }
    const fin = page.getByRole('button', { name: 'Terminar' });
    draw.disabled = await fin.isDisabled().catch(() => 'n/a');
    if (!(await fin.isDisabled().catch(() => true))) {
      await fin.click({ timeout: 8000 });
      await page.waitForTimeout(800);
      const nameInput = page.getByPlaceholder('Mi parcela');
      if ((await nameInput.count()) > 0) {
        await nameInput.fill('Parcela Prod Test');
        await page.getByRole('button', { name: 'Crear', exact: true }).click({ timeout: 8000 });
        await page.waitForTimeout(6000);
      } else {
        draw.error = 'no apareció input Mi parcela tras Terminar';
      }
    } else {
      draw.error = 'Terminar sigue disabled tras 4 clics';
    }
  }

  const state = {
    url: page.url(),
    bodyChars: await page.evaluate(() => document.body.innerText.length),
    h3: await page.locator('h3').allInnerTexts().catch(() => []),
    hasTestParcel: (await page.locator('h3:has-text("Parcela Prod Test")').count()) > 0,
    snippet: (await page.evaluate(() => document.body.innerText)).slice(0, 500),
    blankOverlay: await page.evaluate(() => {
      // algún div blanco a pantalla completa que tape todo
      const els = [...document.querySelectorAll('div')].filter((d) => {
        const r = d.getBoundingClientRect();
        const s = getComputedStyle(d);
        return r.width >= innerWidth - 5 && r.height >= innerHeight - 5 && s.position === 'fixed' && s.backgroundColor.includes('255') && s.display !== 'none' && s.visibility !== 'hidden';
      });
      return els.length;
    }),
  };
  await page.screenshot({ path: 'C:/Users/Administrador/AppData/Local/Temp/opencode/after-crear-prod.png' });
  return { draw, state, errors: errors.slice(0, 15), failed: failed.slice(0, 15) };
}
