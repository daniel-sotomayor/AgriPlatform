export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 300) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  await page.goto('http://localhost:5173/login', { waitUntil: 'domcontentloaded' });
  await sleep(1500);

  const title = await page.title();
  t('title con keywords', /AgriPlatform/.test(title) && /(Agrícolas|agrícolas)/.test(title), title);

  const meta = async (sel) => page.locator(sel).getAttribute('content').catch(() => '');
  const desc = await meta('meta[name="description"]');
  t('meta description >=120 chars', desc.length >= 120, `${desc.length} chars`);
  const kw = await meta('meta[name="keywords"]');
  t('meta keywords', kw.length > 40, kw.slice(0, 80));
  const og = await meta('meta[property="og:title"]');
  t('og:title presente', !!og, og || 'ausente');
  const ogImg = await meta('meta[property="og:image"]');
  t('og:image apunta a og-image.png', /og-image\.png$/.test(ogImg || ''), ogImg || 'ausente');
  const tw = await meta('meta[name="twitter:card"]');
  t('twitter:card', tw === 'summary_large_image', tw || 'ausente');
  const canonical = await page.locator('link[rel="canonical"]').getAttribute('href').catch(() => '');
  t('canonical presente', /agriplatform-web\.onrender\.com/.test(canonical || ''), canonical || 'ausente');

  const robots = await page.request.get('http://localhost:5173/robots.txt');
  const robotsTxt = await robots.text().catch(() => '');
  t('robots.txt con sitemap', robots.ok() && /Sitemap:/.test(robotsTxt), `status=${robots.status()}`);

  const sitemap = await page.request.get('http://localhost:5173/sitemap.xml');
  const smTxt = await sitemap.text().catch(() => '');
  t('sitemap.xml con URL raíz', sitemap.ok() && /agriplatform-web\.onrender\.com\/<\/loc>/.test(smTxt), `status=${sitemap.status()}`);

  const ogimg = await page.request.get('http://localhost:5173/og-image.png');
  t('og-image.png accesible', ogimg.ok() && (await ogimg.body()).length > 10000, `status=${ogimg.status()} len=${(await ogimg.body()).length}`);

  const ld = await page.locator('script[type="application/ld+json"]').count();
  t('JSON-LD SoftwareApplication', ld > 0, `count=${ld}`);

  console.log('SEO_CHECK ' + JSON.stringify(out, null, 2));
  return out;
}
