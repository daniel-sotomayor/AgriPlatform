import { chromium } from 'playwright';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') console.log('[console.error]', m.text().slice(0, 200)); });
page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 200)));

await page.goto('http://localhost:5173/login', { waitUntil: 'domcontentloaded' });
await sleep(1500);
await page.fill('input[type="email"]', 'daniel@agriplatform.com');
await page.fill('input[type="password"]', 'Daniel.123');
await page.click('button[type="submit"]');
await page.waitForURL('**/', { timeout: 15000 }).catch(() => {});
await sleep(2500);

await page.goto('http://localhost:5173/parcels', { waitUntil: 'domcontentloaded' });
await sleep(2000);
await page.getByRole('button', { name: /Nueva Parcela|Crear Parcela/ }).first().click();
await sleep(4000);
const nCanvas = await page.locator('canvas').count();
console.log('canvas count:', nCanvas);
const box = await page.locator('canvas').first().boundingBox();
console.log('box:', JSON.stringify(box));
for (const [fx, fy] of [[0.35, 0.35], [0.62, 0.35], [0.62, 0.62], [0.35, 0.62]]) {
  await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
  await sleep(500);
}
const fin = page.getByRole('button', { name: 'Terminar' });
console.log('Terminar count:', await fin.count());
console.log('Terminar disabled:', await fin.first().isDisabled().catch((e) => 'ERR:' + e.message.slice(0, 80)));
const hint = await page.locator('text=Polígono').first().innerText().catch(() => '(sin texto polígono)');
console.log('hint:', hint);
await b.close();
