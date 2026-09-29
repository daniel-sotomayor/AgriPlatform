export default async function run(page, ui) {
  const res = {};

  await page.locator('header h1').waitFor({ timeout: 20000 });
  res.tituloHero = await page.locator('header h1').innerText();

  res.secciones = await page.evaluate(() =>
    ['nosotros', 'tramites', 'historia', 'autoridades', 'contacto'].filter((id) => !!document.getElementById(id)),
  );

  res.revealOcultosInicial = await page.evaluate(
    () => Array.from(document.querySelectorAll('div')).filter((d) => d.style.opacity === '0').length,
  );

  await page.evaluate(async () => {
    const step = window.innerHeight * 0.75;
    for (let y = 0; y <= document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 130));
    }
  });
  await page.waitForTimeout(900);
  res.revealOcultosTrasScroll = await page.evaluate(
    () => Array.from(document.querySelectorAll('div')).filter((d) => d.style.opacity === '0').length,
  );

  await page.getByRole('link', { name: 'Consulta pública' }).first().click();
  await page.waitForURL('**/portal', { timeout: 10000 });
  await page.getByText('← Volver al inicio').waitFor({ timeout: 10000 });
  res.portal = 'ok';

  await page.getByText('← Volver al inicio').click();
  await page.waitForURL((u) => u.pathname === '/', { timeout: 10000 });
  await page.locator('header h1').waitFor({ timeout: 10000 });
  res.vueltaInicio = 'ok';

  await page.getByRole('link', { name: 'Iniciar sesión' }).first().click();
  await page.waitForURL('**/login', { timeout: 10000 });
  await page.getByPlaceholder('admin, funcionario1, productor1').waitFor({ timeout: 15000 });
  await page.getByPlaceholder('admin, funcionario1, productor1').fill('admin');
  await page.getByPlaceholder('••••••••').fill('Admin123!');
  await page.getByRole('button', { name: /Iniciar sesi.n/ }).click();
  let login = 'timeout';
  try {
    await page.waitForURL('**/app**', { timeout: 15000 });
    login = 'ok';
  } catch (e) {}
  res.login = login;
  res.urlFinal = page.url();
  return res;
}
