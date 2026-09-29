import { chromium } from 'playwright';
const BASE = 'http://localhost:5173';
const GEO = { latitude: 10.1685, longitude: -68.0103 };
const email = `geo${Date.now()}@test.com`;
const reg = await fetch('http://localhost:3000/api/v1/auth/register', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password: 'Test.1234', full_name: 'Geo Test' }),
});
console.log('REGISTER', reg.status);

async function dash(withGeo) {
  const browser = await chromium.launch();
  const opts = { locale: 'es-CO' };
  if (withGeo) Object.assign(opts, { permissions: ['geolocation'], geolocation: GEO });
  const page = await (await browser.newContext(opts)).newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 150)); });
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill('Test.1234');
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click();
  await page.waitForSelector('h1:has-text("Dashboard")', { timeout: 20000 });
  let header = '';
  for (let i = 0; i < 25; i++) {
    header = await page.locator('main').innerText().catch(() => '');
    const m = header.match(/Resumen de tu actividad[^\n]*/);
    if (m && m[0].includes('📍')) break;
    await page.waitForTimeout(1000);
  }
  const m = header.match(/Resumen de tu actividad[^\n]*/);
  await page.screenshot({ path: `C:/Users/Administrador/AppData/Local/Temp/opencode/geo-${withGeo ? 'grant' : 'deny'}.png` });
  await browser.close();
  return { header: m ? m[0] : header.slice(0, 200), errors: errors.slice(0, 5) };
}
console.log('CON_PERMISO:', JSON.stringify(await dash(true), null, 1));
console.log('SIN_PERMISO:', JSON.stringify(await dash(false), null, 1));
