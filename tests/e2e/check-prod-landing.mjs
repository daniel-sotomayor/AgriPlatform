export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const BASE = 'https://agriplatform-web.onrender.com';

  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await sleep(3500);

  t('LANDING: navbar visible (prod)', await page.locator('[data-testid="landing-navbar"]').isVisible().catch(() => false));
  const h1 = await page.locator('h1').first().innerText().catch(() => '');
  t('LANDING: h1 "Decide con datos" (prod)', /Decide con datos/.test(h1), h1.slice(0, 60));
  t('LANDING: CTAs hero (prod)', (await page.locator('[data-testid="landing-cta-register"]').count()) > 0);

  const globe = await page.locator('canvas[aria-hidden="true"]').first().boundingBox().catch(() => null);
  t('LANDING: globo canvas (prod)', !!globe && globe.width > 200, globe && `${Math.round(globe.width)}x${Math.round(globe.height)}`);

  const metrics = await page.locator('[data-testid="landing-metrics"]').innerText().catch(() => '');
  t('LANDING: métricas (prod)', /microservicios/.test(metrics), metrics.slice(0, 60).replace(/\n/g, ' '));

  t('LANDING: sección de video (prod)', await page.locator('[data-testid="landing-video"]').isVisible().catch(() => false));
  t('LANDING: botón play video (prod)', (await page.locator('[data-testid="landing-video-play"]').count()) > 0);

  const modCards = await page.locator('#modulos .rounded-2xl').count();
  t('LANDING: ≥6 módulos (prod)', modCards >= 6, `cards=${modCards}`);

  const srcLinks = await page.locator('#fuentes a[target="_blank"]').count();
  t('LANDING: ≥6 fuentes con link (prod)', srcLinks >= 6, `links=${srcLinks}`);

  await page.locator('#mapa').scrollIntoViewIfNeeded().catch(() => {});
  await sleep(3500);
  const tiles = await page.locator('#mapa img.leaflet-tile').count();
  t('LANDING: tiles satelitales (prod)', tiles >= 1, `tiles=${tiles}`);
  const polys = await page.locator('#mapa path.leaflet-interactive').count();
  t('LANDING: sin parcelas dibujadas (prod)', polys === 0, `polys=${polys}`);

  t('LANDING: sección testimonios (prod)', (await page.locator('[data-testid="landing-testimonials"]').count()) > 0);
  t('LANDING: formulario testimonio (prod)', (await page.locator('[data-testid="testimonial-form"]').count()) > 0);
  const starEight = page.locator('[data-testid="testimonial-rating"] button[aria-label="8 estrellas"]');
  if ((await starEight.count()) > 0) {
    await starEight.click().catch(() => {});
    await sleep(300);
    const val = await page.locator('[data-testid="testimonial-rating"]').getAttribute('data-value');
    t('LANDING: estrellas clickeables (prod)', val === '8', `data-value=${val}`);
  } else {
    t('LANDING: estrellas clickeables (prod)', false, 'botón no encontrado');
  }

  const proPrice = await page.locator('[data-testid="landing-plan-pro"]').innerText().catch(() => '');
  t('LANDING: plan Pro $9/mes (prod)', /\$9/.test(proPrice), proPrice.slice(0, 40).replace(/\n/g, ' '));

  await page.locator('[data-testid="faq-item-1"]').click().catch(() => {});
  await sleep(500);
  t('LANDING: FAQ abre respuesta (prod)', await page.locator('[data-testid="faq-answer-1"]').isVisible().catch(() => false));

  await page.locator('[data-testid="landing-cta-final"]').scrollIntoViewIfNeeded().catch(() => {});
  await page.locator('[data-testid="landing-cta-final"]').click().catch(() => {});
  await sleep(2000);
  t('LANDING: CTA final → /register (prod)', page.url().includes('/register'), page.url());

  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await sleep(1500);

  const bannerPrivacy = page.locator('[data-testid="cookie-privacy"]');
  if ((await bannerPrivacy.count()) > 0) {
    await bannerPrivacy.click().catch(() => {});
    await sleep(600);
    t('LANDING: banner cookies → modal (prod)', await page.locator('[data-testid="privacy-modal"]').isVisible().catch(() => false));
    await page.locator('[data-testid="privacy-modal-close"]').click().catch(() => {});
    await sleep(400);
    await page.locator('[data-testid="cookie-accept"]').click().catch(() => {});
    await sleep(400);
  }
  t('LANDING: banner aceptado (prod)', (await page.locator('[data-testid="cookie-banner"]').count()) === 0);

  const footerPrivacy = page.locator('[data-testid="footer-privacy"]');
  t('LANDING: footer con botón de privacidad (prod)', (await footerPrivacy.count()) > 0);
  await footerPrivacy.first().scrollIntoViewIfNeeded().catch(() => {});
  await footerPrivacy.first().click().catch(() => {});
  await sleep(600);
  t('LANDING: modal de privacidad (prod)', await page.locator('[data-testid="privacy-modal"]').isVisible().catch(() => false));
  await page.locator('[data-testid="privacy-modal-close"]').click().catch(() => {});
  await sleep(400);
  t('LANDING: modal cerrado (prod)', (await page.locator('[data-testid="privacy-modal"]').count()) === 0);

  const plants = await page.locator('#problema canvas[data-testid^="plant-"]').count();
  t('LANDING: animaciones de plantas (prod)', plants === 2, `plants=${plants}`);

  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  const iw = await page.evaluate(() => window.innerWidth);
  t('LANDING: sin overflow horizontal (prod)', sw <= iw + 1, `scrollWidth=${sw} innerWidth=${iw}`);

  console.log('LANDING_PROD_CHECK ' + JSON.stringify(out, null, 2));
  return out;
}
