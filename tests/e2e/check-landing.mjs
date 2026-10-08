export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  await page.goto('http://localhost:5173/', { waitUntil: 'domcontentloaded' });
  await sleep(2500);

  // Navbar + hero
  t('LANDING: navbar visible', await page.locator('[data-testid="landing-navbar"]').isVisible().catch(() => false));
  const h1 = await page.locator('h1').first().innerText().catch(() => '');
  t('LANDING: h1 "Decide con datos"', /Decide con datos/.test(h1), h1.slice(0, 60));
  t('LANDING: CTAs hero', (await page.locator('[data-testid="landing-cta-register"]').count()) > 0 && (await page.locator('[data-testid="landing-cta-login"]').count()) > 0);

  // Globo terráqueo (canvas con dimensiones reales)
  const globe = await page.locator('canvas[aria-hidden="true"]').first().boundingBox().catch(() => null);
  t('LANDING: globo canvas renderizado', !!globe && globe.width > 200 && globe.height > 200, globe && `${Math.round(globe.width)}x${Math.round(globe.height)}`);

  // Métricas
  const metrics = await page.locator('[data-testid="landing-metrics"]').innerText().catch(() => '');
  t('LANDING: métricas (11 microservicios)', /11/.test(metrics) && /microservicios/.test(metrics), metrics.slice(0, 80).replace(/\n/g, ' '));

  // Video explicativo
  t('LANDING: sección de video', await page.locator('[data-testid="landing-video"]').isVisible().catch(() => false));
  t('LANDING: botón play del video', (await page.locator('[data-testid="landing-video-play"]').count()) > 0);

  // Módulos
  const modCards = await page.locator('#modulos .rounded-2xl').count();
  t('LANDING: ≥6 módulos', modCards >= 6, `cards=${modCards}`);

  // Fuentes con links externos
  const srcLinks = await page.locator('#fuentes a[target="_blank"]').count();
  t('LANDING: ≥6 fuentes con link', srcLinks >= 6, `links=${srcLinks}`);

  // Mapa satelital (Leaflet + tiles Esri)
  await page.locator('#mapa').scrollIntoViewIfNeeded().catch(() => {});
  await sleep(2500);
  t('LANDING: contenedor mapa', (await page.locator('[data-testid="landing-satellite-map"]').count()) > 0);
  const tiles = await page.locator('#mapa img.leaflet-tile').count();
  t('LANDING: tiles satelitales cargando', tiles >= 1, `tiles=${tiles}`);
  const polys = await page.locator('#mapa path.leaflet-interactive').count();
  t('LANDING: sin parcelas dibujadas en el mapa', polys === 0, `polys=${polys}`);

  // Testimonios (C3): sección + formulario + lista o empty-state
  await page.locator('#testimonios').scrollIntoViewIfNeeded().catch(() => {});
  await sleep(1200);
  t('LANDING: sección testimonios', await page.locator('[data-testid="landing-testimonials"]').isVisible().catch(() => false));
  t('LANDING: formulario testimonio', await page.locator('[data-testid="testimonial-form"]').isVisible().catch(() => false));
  // Selector de estrellas tipo Play Store: clic en "8 estrellas" → rating 8
  const starEight = page.locator('[data-testid="testimonial-rating"] button[aria-label="8 estrellas"]');
  if ((await starEight.count()) > 0) {
    await starEight.click().catch(() => {});
    await sleep(200);
    const val = await page.locator('[data-testid="testimonial-rating"]').getAttribute('data-value');
    t('LANDING: estrellas clickeables (rating → 8)', val === '8', `data-value=${val}`);
  } else {
    t('LANDING: estrellas clickeables (rating → 8)', false, 'botón 8 estrellas no encontrado');
  }
  const tItems = await page.locator('[data-testid="testimonial-item"]').count();
  const tEmpty = await page.locator('[data-testid="testimonials-empty"]').count();
  t('LANDING: lista de testimonios o empty-state', tItems > 0 || tEmpty > 0, `items=${tItems} empty=${tEmpty}`);

  // Precios reales (PLANS)
  const proPrice = await page.locator('[data-testid="landing-plan-pro"]').innerText().catch(() => '');
  t('LANDING: plan Pro $9/mes', /\$9/.test(proPrice) && /\/mes/.test(proPrice), proPrice.slice(0, 50).replace(/\n/g, ' '));
  const freePrice = await page.locator('[data-testid="landing-plan-free"]').innerText().catch(() => '');
  t('LANDING: plan Gratuito $0', /\$0/.test(freePrice), freePrice.slice(0, 40).replace(/\n/g, ' '));
  t('LANDING: 3 planes', (await page.locator('[data-testid^="landing-plan-"]').count()) >= 3);

  // FAQ acordeón (item 1 inicia cerrado)
  await page.locator('[data-testid="faq-item-1"]').click().catch(() => {});
  await sleep(400);
  t('LANDING: FAQ abre respuesta', await page.locator('[data-testid="faq-answer-1"]').isVisible().catch(() => false));

  // CTA → registro
  await page.locator('[data-testid="landing-cta-final"]').scrollIntoViewIfNeeded().catch(() => {});
  await page.locator('[data-testid="landing-cta-final"]').click().catch(() => {});
  await sleep(1200);
  t('LANDING: CTA final → /register', page.url().includes('/register'), page.url());

  // Volver y probar login desde navbar
  await page.goto('http://localhost:5173/', { waitUntil: 'domcontentloaded' });
  await sleep(1500);
  await page.locator('[data-testid="landing-nav-login"]').click().catch(() => {});
  await sleep(1000);
  t('LANDING: nav login → /login', page.url().includes('/login'), page.url());

  // Aviso de cookies: enlace abre el modal de privacidad
  await page.goto('http://localhost:5173/', { waitUntil: 'domcontentloaded' });
  await sleep(1000);
  const bannerPrivacy = page.locator('[data-testid="cookie-privacy"]');
  if ((await bannerPrivacy.count()) > 0) {
    await bannerPrivacy.click().catch(() => {});
    await sleep(500);
    t('LANDING: banner cookies → abre modal', await page.locator('[data-testid="privacy-modal"]').isVisible().catch(() => false));
    await page.locator('[data-testid="privacy-modal-close"]').click().catch(() => {});
    await sleep(300);
    await page.locator('[data-testid="cookie-accept"]').click().catch(() => {});
    await sleep(400);
  }
  t('LANDING: banner aceptado (no visible)', (await page.locator('[data-testid="cookie-banner"]').count()) === 0);

  // Footer: modal de privacidad
  const footerPrivacy = page.locator('[data-testid="footer-privacy"]');
  t('LANDING: footer con botón de privacidad', (await footerPrivacy.count()) > 0);
  await footerPrivacy.first().scrollIntoViewIfNeeded().catch(() => {});
  await footerPrivacy.first().click().catch(() => {});
  await sleep(500);
  t('LANDING: modal de privacidad abierto', await page.locator('[data-testid="privacy-modal"]').isVisible().catch(() => false));
  t('LANDING: modal menciona datos y cookies', await page.evaluate(() => {
    const el = document.querySelector('[data-testid="privacy-modal"]');
    const txt = el?.textContent || '';
    return /datos/i.test(txt) && /cookies/i.test(txt);
  }));
  await page.locator('[data-testid="privacy-modal-close"]').click().catch(() => {});
  await sleep(400);
  t('LANDING: modal de privacidad cerrado', (await page.locator('[data-testid="privacy-modal"]').count()) === 0);

  // Animaciones de plantas en beneficios
  const plants = await page.locator('#problema canvas[data-testid^="plant-"]').count();
  t('LANDING: animaciones de plantas en beneficios', plants === 2, `plants=${plants}`);

  // Sin scroll horizontal
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  const iw = await page.evaluate(() => window.innerWidth);
  t('LANDING: sin overflow horizontal', sw <= iw + 1, `scrollWidth=${sw} innerWidth=${iw}`);

  // Tema oscuro respetado
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await sleep(300);
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  t('LANDING: tema oscuro aplica', /rgb\(\d+, \d+, \d+\)/.test(bg) && (() => {
    const m = bg.match(/\d+/g);
    if (!m) return false;
    const [r, g, b] = m.map(Number);
    return r < 60 && g < 60 && b < 80;
  })(), bg);
  await page.evaluate(() => document.documentElement.classList.remove('dark'));

  console.log('LANDING_CHECK ' + JSON.stringify(out, null, 2));
  return out;
}
