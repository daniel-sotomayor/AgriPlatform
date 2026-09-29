export default async function run(page) {
  const out = [];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await page.goto('https://agriplatform-web.onrender.com/login', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  await page.getByRole('button', { name: 'Daniel (Agricultor)' }).click().catch(() => {});
  await sleep(5000);
  const data = await page.evaluate(async () => {
    const token = localStorage.getItem('token');
    const r = await fetch('https://agriplatform-api.onrender.com/api/v1/parcels', {
      headers: { Authorization: 'Bearer ' + token },
    });
    const j = await r.json();
    return j.map((p) => ({
      name: p.name,
      geometryType: p.geometry && p.geometry.type,
      coordsDepthSample: JSON.stringify(p.geometry && p.geometry.coordinates).slice(0, 240),
      firstElemIsArray: !!(p.geometry && p.geometry.coordinates && Array.isArray(p.geometry.coordinates[0])),
      firstElemSample: JSON.stringify(p.geometry && p.geometry.coordinates && p.geometry.coordinates[0]).slice(0, 120),
    }));
  }).catch((e) => [{ error: String(e) }]);
  console.log('PARCELS ' + JSON.stringify(data, null, 1));
  return out;
}
