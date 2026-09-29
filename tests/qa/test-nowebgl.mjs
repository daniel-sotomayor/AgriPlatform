import { chromium } from 'playwright';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch({ args: ['--disable-3d-apis', '--disable-gpu'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + String(e).slice(0, 300)));

await page.goto('http://localhost:5173/login', { waitUntil: 'domcontentloaded' });
await sleep(1500);
await page.fill('input[type="email"]', 'daniel@agriplatform.com');
await page.fill('input[type="password"]', 'Daniel.123');
await page.click('button[type="submit"]');
await page.waitForURL('**/', { timeout: 15000 }).catch(() => {});
await sleep(3000);

await page.goto('http://localhost:5173/parcels', { waitUntil: 'domcontentloaded' });
await sleep(2500);
const sidebarOk = (await page.locator('aside').count()) > 0;
console.log('1) /parcels carga con sidebar (sin crash):', sidebarOk);

await page.getByRole('button', { name: /Nueva Parcela|Crear Parcela/ }).first().click();
await sleep(2000);
const fallback = await page.getByText('Mapa no disponible', { exact: false }).count();
console.log('2) fallback WebGL visible en modal:', fallback > 0);
const formOk = (await page.getByPlaceholder('Mi parcela').count()) > 0;
console.log('3) formulario del modal accesible:', formOk);

await page.getByRole('button', { name: 'Usar terreno de ejemplo' }).click();
await sleep(600);
const ready = (await page.getByText('Polígono listo', { exact: false }).count()) > 0;
console.log('4) polígono de ejemplo aplicado:', ready);

await page.getByPlaceholder('Mi parcela').fill('Parcela SinWebGL');
await page.getByRole('button', { name: 'Crear', exact: true }).click();
await sleep(4000);
const created = (await page.locator('h3:has-text("Parcela SinWebGL")').count()) > 0;
console.log('5) parcela creada sin WebGL:', created);

// vista de mapa también debe degradar sin tumbar la app
await page.goto('http://localhost:5173/parcels', { waitUntil: 'domcontentloaded' });
await sleep(2000);
const mapBtn = page.locator('button[title], aside + div button').filter({ has: page.locator('svg') });
console.log('6) app sigue viva tras navegar:', (await page.locator('aside').count()) > 0);

console.log('errores JS:', errors.length ? errors : 'ninguno');
await b.close();
process.exit(created && fallback > 0 && sidebarOk && errors.length === 0 ? 0 : 1);
