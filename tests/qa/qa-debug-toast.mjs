export default async function run(page, ui) {
  const out = {};
  const searchBox = page.locator('input[placeholder*="550e8400"]').first();
  out.ph = await searchBox.getAttribute('placeholder');
  await searchBox.fill('123');
  out.q = await searchBox.inputValue();
  const btn = page.getByRole('button', { name: 'Consultar' });
  out.btnCount = await btn.count();
  await btn.first().click();
  await page.waitForTimeout(1500);
  out.toasts = await page.evaluate(() =>
    Array.from(document.querySelectorAll('[class*=toast],[role=alert]')).map((e) => e.innerText)
  );
  out.bodyHasFolio = await page.evaluate(() => document.body.innerText.includes('Folio inv'));
  out.anyToastText = await page.evaluate(() => {
    const m = document.body.innerText.match(/Folio[^\n]*/);
    return m ? m[0] : null;
  });
  return out;
}
