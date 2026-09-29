import { chromium } from 'playwright';

const BASE = 'http://localhost:5173';
const GEO = { latitude: 10.1685, longitude: -68.0103 }; // Valencia (no Bogotá)
const email = `geo${Date.now()}@test.com`;

const reg = await fetch('http://localhost:3000/api/v1/auth/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password: 'Test.1234', full_name: 'Geo Test' }),
});
console.log('REGISTER', reg.status);

async function dashLabel(withGeo) {
  const browser = await chromium.launch();
  const opts = { locale: 'es-CO' };
  if (withGeo) Object.assign(opts, { permissions: ['geolocation'], geolocation: GEO });
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.locator("input[type=\"email\"]").fill(email);
  await page.locator("input[type=\"password\"]").fill('Test.1234');
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click();
  await page.waitForSelector('h1:has-text("Dashboard")', { timeout: 20000 });
  let label = '';
  for (let i = 0; i < 30; i++) {
    const txt = await page.locator('h1 + p, h1 ~ p').first().innerText().catch(() => '');
    if (txt.includes('📍')) { label = txt; break; }
    await page.waitForTimeout(1000);
  }
  const body = await page.locator('body').innerText();
  const hasWeather = /\d+°C/.test(body);
  await page.screenshot({ path: `C:/Users/Administrador/AppData/Local/Temp/opencode/geo-${withGeo ? 'grant' : 'deny'}.png` });
  await browser.close();
  return { label, hasWeather };
}

const grant = await dashLabel(true);
console.log('CON_PERMISO:', JSON.stringify(grant));
const deny = await dashLabel(false);
console.log('SIN_PERMISO:', JSON.stringify(deny));
