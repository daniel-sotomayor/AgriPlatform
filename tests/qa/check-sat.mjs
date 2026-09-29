const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function run(page) {
  const results = [];
  const t = (name, ok, info='') => results.push({name, ok: Boolean(ok), info: String(info).slice(0,200)});
  try {
    await page.goto('http://localhost:5173/login', {waitUntil:'domcontentloaded'});
    await sleep(1500);
    await page.getByRole('button', {name: 'Daniel (Agricultor)'}).click();
    await sleep(3000);
    await page.goto('http://localhost:5173/parcels', {waitUntil:'domcontentloaded'});
    await sleep(5000);
    t('leaflet container existe', (await page.locator('.leaflet-container').count()) > 0);
    const tiles = await page.locator('img.leaflet-tile').all();
    t('teselas renderizadas', tiles.length > 0, `n=${tiles.length}`);
    let esri=0, loaded=0;
    for (const tl of tiles) {
      const src = await tl.getAttribute('src');
      const nw = await tl.evaluate(el => el.naturalWidth).catch(()=>0);
      if (src && src.includes('arcgisonline')) esri++;
      if (nw > 0) loaded++;
    }
    t('teselas Esri (satélite)', esri > 0, `esri=${esri}`);
    t('teselas con píxeles reales', loaded > 0, `loaded=${loaded}/${tiles.length}`);
    const zoom = await page.locator('.leaflet-control-zoom-in').count();
    t('controles Leaflet (zoom)', zoom > 0);
    await page.screenshot({path:'C:/Users/Administrador/AppData/Local/Temp/opencode/sat-parcels.png', fullPage:false});
    // detalle de parcela con geometría -> MapView
    await page.goto('http://localhost:5173/parcels', {waitUntil:'domcontentloaded'});
    await sleep(2000);
    const det = page.locator('.card', {hasText:'Lote Persistencia'}).first();
    if (await det.count()) {
      await det.getByRole('link', {name:'Detalles'}).click();
      await sleep(4000);
      const mvs = await page.locator('img.leaflet-tile').count();
      t('MapView detalle: teselas satélite', mvs > 0, `tiles=${mvs}`);
      const svg = await page.locator('svg.leaflet-interactive').count();
      t('MapView detalle: polígono parcela', svg > 0, `paths=${svg}`);
      await page.screenshot({path:'C:/Users/Administrador/AppData/Local/Temp/opencode/sat-detail.png'});
    } else t('MapView detalle: parcela "Lote Persistencia" encontrada', false, 'no card');
  } catch(e) { results.push({name:'ERROR', ok:false, info:String(e).slice(0,300)}); }
  const p = results.filter(r=>r.ok).length;
  return {summary: `${p}/${results.length} passed`, results};
}
