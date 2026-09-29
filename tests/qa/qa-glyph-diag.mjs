export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  await page.route('**://fonts.googleapis.com/**', (r) => r.abort());
  await page.route('**://fonts.gstatic.com/**', (r) => r.abort());
  await page.setViewportSize({ width: 1280, height: 1500 });

  await page.goto('http://localhost:5173/register', { waitUntil: 'domcontentloaded' });
  await sleep(2500);

  await page.evaluate(
    () =>
      new Promise((resolve) => {
        const s = document.createElement('script');
        s.textContent = 'window.__qaGoogleSetup && window.__qaGoogleSetup()';
        document.head.appendChild(s);
        s.remove();
        setTimeout(resolve, 200);
      }),
  );
  await sleep(600);

  // ¿Cómo se renderiza realmente el emoji de bandera en este navegador?
  const glyph = await page.evaluate(() => {
    const span = document.createElement('span');
    span.textContent = '🇨🇴';
    span.style.cssText = 'font-size:96px;position:absolute;top:0;left:0;background:#fff;z-index:99999';
    document.body.appendChild(span);
    const r = span.getBoundingClientRect();
    return { text: span.textContent, w: r.width, h: r.height };
  });
  t('medida del glifo 🇨🇴 a 96px', glyph.w > 0 && glyph.h > 0, JSON.stringify(glyph));
  await page.screenshot({ path: 'C:/Users/ADMINI~1/AppData/Local/Temp/opencode/glyph-test.png', clip: { x: 0, y: 0, width: 300, height: 140 } }).catch((e) => t('screenshot glifo', false, String(e)));
  await page.evaluate(() => document.querySelector('span[style*="96px"]')?.remove());

  // Dropdown abierto con viewport alto
  await page.locator('[data-testid="phone-country-select"]').click();
  await sleep(600);
  await page.screenshot({ path: 'C:/Users/ADMINI~1/AppData/Local/Temp/opencode/phone-dropdown-full.png' }).catch(() => {});

  // Búsqueda de Colombia + selección
  await page.locator('[data-testid="phone-country-search"]').fill('col');
  await sleep(400);
  await page.locator('[data-testid="phone-country-option"]').first().click();
  await sleep(400);
  await page.locator('[data-testid="phone-national-input"]').fill('3001234567');
  await sleep(500);
  await page.screenshot({ path: 'C:/Users/ADMINI~1/AppData/Local/Temp/opencode/phone-final.png' }).catch(() => {});

  t('botón final con bandera CO', (await page.locator('[data-testid="phone-country-select"]').innerText()).includes('+57'));

  console.log('DIAG ' + JSON.stringify(out, null, 2));
  return out;
}
