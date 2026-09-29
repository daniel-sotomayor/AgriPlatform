export default async function run(page, ui) {
  const out = {};

  // 1. Búsqueda única: campo dígito-only
  const searchBox = page.locator('input[inputmode="numeric"]').first();
  out.searchBox = await searchBox.count();
  await searchBox.fill('abc123x');
  out.searchFiltered = await searchBox.inputValue(); // esperado '123'

  // 2. Buscar "1" (DB vacía) → sin resultados
  await searchBox.fill('1');
  await page.getByRole('button', { name: 'Consultar' }).first().click();
  await page
    .getByText('No se encontraron documentos con ese número')
    .first()
    .waitFor({ timeout: 10000 });
  out.notFoundShown = true;
  out.chipsEmpty = await page.locator('.badge').count().catch(() => 'n/a');

  // 3. Panel mapa satelital
  await page.locator('button', { hasText: 'Mapa público' }).first().click();
  await page.waitForSelector('.maplibregl-canvas', { timeout: 15000 });
  await page.waitForTimeout(5000);
  out.mapCanvas = await page.locator('.maplibregl-canvas').count();
  out.esriTiles = await page.evaluate(
    () =>
      performance
        .getEntriesByType('resource')
        .filter((r) => r.name.includes('arcgisonline')).length
  );
  out.demotiles = await page.evaluate(
    () =>
      performance
        .getEntriesByType('resource')
        .filter((r) => r.name.includes('demotiles')).length
  );

  // 4. Panel denuncia V/J/R
  await page.locator('button', { hasText: 'Denunciar latifundio' }).first().click();
  await page.waitForTimeout(400);
  const ced = page.locator('input[placeholder="12345678"]').first();
  out.cedulaVisible = await ced.count();
  await ced.fill('abc12345678xyz');
  out.cedVFiltrado = await ced.inputValue(); // solo dígitos, máx 9
  await page.getByRole('button', { name: 'J', exact: true }).first().click();
  out.hintJ = await page.getByText('Ej: J-12232423-1').count();
  const cedJ = page.locator('input[placeholder="122324231"]').first();
  await cedJ.fill('1234567890123');
  out.cedJ = await cedJ.inputValue(); // cap 9

  // 5. Submit completo → éxito
  await page.locator('input[placeholder="Su nombre"]').fill('QA Automatizado');
  await page
    .locator('input[placeholder="Municipio, parroquia, sector o coordenadas GPS"]')
    .fill('Municipio QA, parroquia Test');
  await page.locator('textarea').fill('Prueba automatizada de denuncia V/J/R.');
  await page.getByRole('button', { name: 'Enviar Denuncia' }).click();
  await page.getByText('Denuncia Recibida').first().waitFor({ timeout: 15000 });
  out.denunciaEnviada = true;

  // 6. Volver a búsqueda tras éxito
  out.url = page.url();
  return out;
}
