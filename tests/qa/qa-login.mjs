export default async function run(page, ui) {
  await page.getByRole('button', { name: /Iniciar sesi.n/ }).first().waitFor({ timeout: 20000 });
  const before = await ui.snapshot();
  const portalBtn = before.match(/@(e\d+) button "Iniciar sesi.n"/)?.[1];
  if (!portalBtn) return { error: 'boton portal no encontrado', before };

  await ui.click(portalBtn);
  await page.waitForURL('**/login', { timeout: 10000 });
  await page.getByPlaceholder('admin, funcionario1, productor1').waitFor({ timeout: 15000 });
  await page.waitForTimeout(300);

  const login = await ui.snapshot();
  const user = login.match(/@(e\d+) textbox "Usuario"/)?.[1];
  const pass = login.match(/@(e\d+) textbox "Contrase.a"/)?.[1];
  const submit = login.match(/@(e\d+) button "Iniciar sesi.n"/)?.[1];
  if (!user || !pass || !submit) return { error: 'elementos login no encontrados', login };

  await ui.fill(user, 'admin');
  await ui.fill(pass, 'Admin123!');
  await ui.click(submit);

  let estado = 'timeout sin navegar';
  try {
    await page.waitForURL('**/app**', { timeout: 15000 });
    estado = 'OK';
  } catch (e) {}
  await page.waitForTimeout(1000);
  const snap = await ui.snapshot();
  return { navegacion: estado, url: page.url(), vista: snap.split('\n').slice(0, 15).join('\n') };
}
