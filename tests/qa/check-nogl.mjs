const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function run(page, ui) {
  const results = [];
  const t = (name, ok, info='') => results.push({name, ok: Boolean(ok), info: String(info).slice(0,200)});
  try {
    await page.goto('http://localhost:5173/login', {waitUntil:'domcontentloaded'});
    await sleep(1500);
    await page.getByRole('button', {name: 'Daniel (Agricultor)'}).click();
    await sleep(3000);
    await page.goto('http://localhost:5173/parcels', {waitUntil:'domcontentloaded'});
    await sleep(2500);
    // alternar a vista de mapa (segundo botón de toggle)
    const toggles = page.locator('main button.p-2');
    t('toggle vista mapa visible', (await toggles.count()) >= 2, `n=${await toggles.count()}`);
    await toggles.nth(1).click();
    await sleep(5000);
    t('GRID vista mapa: leaflet', (await page.locator('.leaflet-container').count()) > 0);
    let tiles=0, loaded=0;
    for (const tl of await page.locator('img.leaflet-tile').all()) {
      tiles++;
      const nw = await tl.evaluate(el => el.naturalWidth).catch(()=>0);
      if (nw > 0) loaded++;
    }
    t('GRID vista mapa: teselas satélite con píxeles', loaded > 0, `${loaded}/${tiles} cargadas`);
    const polis = await page.locator('path.leaflet-interactive').count();
    t('GRID vista mapa: polígonos parcelas', polis > 0, `paths=${polis}`);
    await page.screenshot({path:'C:/Users/Administrador/AppData/Local/Temp/opencode/nogl-gridmap.png'});
    // modal de dibujo con satélite
    await toggles.nth(0).click(); await sleep(800);
    await page.getByRole('button', {name: /Nueva Parcela|Crear Parcela/}).first().click();
    await sleep(3500);
    let dtiles=0, dloaded=0;
    for (const tl of await page.locator('img.leaflet-tile').all()) {
      dtiles++;
      const nw = await tl.evaluate(el => el.naturalWidth).catch(()=>0);
      if (nw > 0) dloaded++;
    }
    t('MODAL dibujo: teselas satélite con píxeles', dloaded > 0, `${dloaded}/${dtiles} cargadas`);
    const box = await page.locator('.leaflet-container').first().boundingBox();
    if (box) {
      const fin = page.getByRole('button', {name: 'Terminar'});
      for (const [fx, fy] of [[0.3,0.3],[0.7,0.3],[0.7,0.7],[0.3,0.7]]) {
        await page.mouse.click(box.x + box.width*fx, box.y + box.height*fy);
        await sleep(350);
      }
      const ok = (await fin.count()) > 0 && !(await fin.isDisabled().catch(()=>true));
      t('MODAL dibujo: 4 puntos → Terminar habilitado', ok);
      const drawn = await page.locator('path.leaflet-interactive').count();
      t('MODAL dibujo: polígono renderizado', drawn > 0, `paths=${drawn}`);
    }
    await page.screenshot({path:'C:/Users/Administrador/AppData/Local/Temp/opencode/nogl-draw.png'});
    // sin rastro del fallback WebGL viejo
    const body = await page.locator('body').innerText().catch(()=>'');
    t('SIN fallback "Mapa no disponible"', !body.includes('Mapa no disponible'));
  } catch(e) { results.push({name:'ERROR', ok:false, info:String(e).slice(0,300)}); }
  const p = results.filter(r=>r.ok).length;
  return {summary: `${p}/${results.length} passed`, results};
}
