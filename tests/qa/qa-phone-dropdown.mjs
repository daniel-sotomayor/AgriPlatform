export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));

  // Google Fonts bloqueado en este entorno: abortarlo para que
  // document.fonts.ready resuelva y page.screenshot no se cuelgue
  await page.route('**://fonts.googleapis.com/**', (r) => r.abort());
  await page.route('**://fonts.gstatic.com/**', (r) => r.abort());
  await page.setViewportSize({ width: 1280, height: 1400 });

  await page.goto('http://localhost:5173/register', { waitUntil: 'domcontentloaded' });
  await sleep(2500);

  // Abre el panel de setup Google (hook QA dev-only; evaluate corre en
  // mundo aislado → se invoca vía <script> que corre en el mundo principal)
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
  await sleep(800);

  const panel = page.locator('[data-testid="phone-country-select"]');
  t('panel Google con selector de país', (await panel.count()) > 0, `count=${await panel.count()}`);

  const btnText = await panel.innerText().catch(() => '');
  t('botón muestra código', /\+\d{1,4}/.test(btnText), JSON.stringify(btnText));
  const btnFlag = panel.locator('span.fi');
  t('botón con bandera SVG', (await btnFlag.count()) === 1, `fi=${await btnFlag.count()}`);
  const btnBg = await btnFlag.first().evaluate((el) => getComputedStyle(el).backgroundImage).catch(() => '');
  t('background apunta a un SVG', btnBg.includes('svg'), btnBg.slice(0, 160));
  t('botón con chevron y look de botón', (await page.locator('svg.lucide-chevron-down').count()) > 0);

  // Abrir dropdown
  await panel.click();
  await sleep(500);
  const search = page.locator('[data-testid="phone-country-search"]');
  t('dropdown abre con buscador', (await search.count()) > 0 && (await search.isVisible()));
  const optCount = await page.locator('[data-testid="phone-country-option"]').count();
  t('lista de países visible', optCount > 100, `options=${optCount}`);
  await page.screenshot({ path: "C:/Users/ADMINI~1/AppData/Local/Temp/opencode/phone-dropdown-open.png", fullPage: false }).catch(() => {});

  // Buscar y elegir Colombia
  await search.fill('col');
  await sleep(400);
  const filteredText = await page.locator('[data-testid="phone-country-option"]').allInnerTexts();
  t('búsqueda filtra a Colombia', filteredText.length >= 1 && filteredText.some((s) => /Colombia/.test(s)), JSON.stringify(filteredText.slice(0, 3)));
  const rowFlagClass = await page.locator('[data-testid="phone-country-option"] span.fi').first().getAttribute('class').catch(() => '');
  t('fila de Colombia con bandera fi-co', /fi-co/.test(rowFlagClass), rowFlagClass);
  await page.locator('[data-testid="phone-country-option"]').first().click();
  await sleep(500);

  const btnText2 = await panel.innerText().catch(() => '');
  t('selección actualiza a +57', /\+57/.test(btnText2), JSON.stringify(btnText2));
  const btnFlagClass2 = await panel.locator('span.fi').getAttribute('class').catch(() => '');
  t('botón ahora muestra bandera CO', /fi-co/.test(btnFlagClass2), btnFlagClass2);
  t('dropdown se cierra al elegir', !(await search.isVisible().catch(() => false)));

  // Número nacional → validación E.164 en vivo
  await page.locator('[data-testid="phone-national-input"]').fill('3001234567');
  await sleep(500);
  const validation = await page.locator('[data-testid="phone-validation"]').innerText().catch(() => '');
  t('validación en vivo con E.164', /Se guardará como \+573001234567/.test(validation), validation);
  await page.screenshot({ path: "C:/Users/ADMINI~1/AppData/Local/Temp/opencode/phone-filled.png", fullPage: false }).catch(() => {});

  // Escape cierra el dropdown
  await panel.click();
  await sleep(400);
  await page.keyboard.press('Escape');
  await sleep(300);
  t('Escape cierra el dropdown', !(await search.isVisible().catch(() => false)));

  t('sin pageerror', errors.length === 0, errors.join(' | '));

  console.log('LOCAL_PHONE ' + JSON.stringify(out, null, 2));
  return out;
}
