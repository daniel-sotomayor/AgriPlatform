export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  await page.goto('http://localhost:5173/login', { waitUntil: 'domcontentloaded' });
  await sleep(1500);
  await page.getByRole('button', { name: 'Daniel (Agricultor)' }).click();
  await sleep(3000);

  const navLink = await page.locator('a[href="/soil-conservation"]').count();
  t('enlace en sidebar', navLink > 0, `links=${navLink}`);

  await page.goto('http://localhost:5173/soil-conservation', { waitUntil: 'domcontentloaded' });
  try {
    await page.waitForSelector('[data-testid="soilcap-source"], [data-testid="soilcap-offline"]', {
      timeout: 60000,
    });
  } catch {}

  const source = await page.locator('[data-testid="soilcap-source"]').count();
  const offline = await page.locator('[data-testid="soilcap-offline"]').count();
  t('badge de fuente', source + offline > 0, `source=${source} offline=${offline}`);

  if (source > 0) {
    const cap = await page.locator('[data-testid="capability-card"]').count();
    t('tarjeta 2.2 capacidad de uso', cap > 0, `card=${cap}`);
    const uses = await page.locator('[data-testid="cap-uses"]').innerText().catch(() => '');
    t('usos permitidos texto', /Cultivos|pastos|Conservación|Protección/.test(uses), uses.slice(0, 80));
    const loss = await page.locator('[data-testid="cap-loss"]').innerText().catch(() => '');
    t('pérdida numérica', /\d/.test(loss), loss);

    const measures = await page.locator('[data-testid="measures-list"] li').count();
    t('2.1 medidas listadas', measures >= 1, `items=${measures}`);

    const lossCard = await page.locator('[data-testid="loss-card"]').innerText().catch(() => '');
    t('2.3 RUSLE con factores', /t\/ha\/año/.test(lossCard) && /R/.test(lossCard) && /LS/.test(lossCard),
      lossCard.replace(/\n/g, ' | ').slice(0, 120));

    const lims = await page.locator('[data-testid="limitations-list"] li').count();
    t('2.4 limitantes listadas', lims >= 1, `items=${lims}`);

    const body = await page.locator('[data-testid="capability-card"]').innerText();
    t('clase USDA visible', /\b(I|II|III|IV|V|VI|VII|VIII)\b/.test(body), body.split('\n')[1] || '');
  }

  console.log('SOILCAP_CHECK ' + JSON.stringify(out, null, 2));
  return out;
}
