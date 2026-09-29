export default async function run(page, ui) {
  await page.locator('header h1').waitFor({ timeout: 20000 });
  await page.evaluate(async () => {
    const step = window.innerHeight * 0.75;
    for (let y = 0; y <= document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 150));
    }
    window.scrollTo(0, document.body.scrollHeight);
  });
  await page.waitForTimeout(1200);
  const hidden = await page.evaluate(() =>
    Array.from(document.querySelectorAll('div'))
      .filter((d) => d.style.opacity === '0')
      .map((d) => (d.textContent || '').trim().slice(0, 60)),
  );
  return { ocultos: hidden.length, textos: hidden };
}
