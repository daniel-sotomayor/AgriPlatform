export default async function run(page, ui) {
  const out = {};
  out.h1 = await page.locator('h1').first().innerText();
  out.iconTiles = await page.locator('.l-icon-tile').count();
  out.iconSvgs = await page.locator('.l-icon-tile svg').count();
  out.emojiLeft = await page.evaluate(() => {
    const txt = document.body.innerText;
    return (txt.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu) || []).length;
  });
  out.consultarBtn = await page.getByText('Consultar expedientes y parcelas').count();
  return out;
}
