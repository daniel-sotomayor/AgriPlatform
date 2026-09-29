export default async function run(page, ui) {
  const out = {};

  // 1. Búsqueda única: campo solo hex+guiones
  const searchBox = page.locator('input[placeholder*="550e8400"]').first();
  out.searchBox = await searchBox.count();
  await searchBox.fill('zz-abc!xyz');
  out.searchFiltered = await searchBox.inputValue(); // solo hex+guiones: '-abc'... espera limpieza

  // 2. Formato inválido → toast
  await searchBox.fill('123');
  await page.getByRole('button', { name: 'Consultar' }).first().click();
  await page.getByText('Folio inválido. Formato').first().waitFor({ timeout: 10000 });
  out.formatToast = true;

  // 3. UUID válido inexistente (DB vacía) → sin resultados
  await searchBox.fill('11111111-2222-3333-4444-555555555555');
  await page.getByRole('button', { name: 'Consultar' }).first().click();
  await page
    .getByText('No se encontraron documentos con ese folio')
    .first()
    .waitFor({ timeout: 10000 });
  out.notFoundShown = true;

  // 4. Panel mapa satelital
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

  // 5. Panel denuncia V/J/R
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

  // 6. Submit completo → éxito
  await page.locator('input[placeholder="Su nombre"]').fill('QA Automatizado');
  await page
    .locator('input[placeholder="Municipio, parroquia, sector o coordenadas GPS"]')
    .fill('Municipio QA, parroquia Test');
  await page.locator('textarea').fill('Prueba automatizada de denuncia V/J/R.');
  await page.getByRole('button', { name: 'Enviar Denuncia' }).click();
  await page.getByText('Denuncia Recibida').first().waitFor({ timeout: 15000 });
  out.denunciaEnviada = true;

  // 7. Fin
  out.url = page.url();
  return out;
}
