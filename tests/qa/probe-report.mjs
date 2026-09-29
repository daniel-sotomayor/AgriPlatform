export default async function run(page) {
  const out = [];
  const t = (name, ok, info = '') => out.push({ name, ok: !!ok, info: String(info).slice(0, 400) });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const base = 'https://agriplatform-web.onrender.com';
  const seen = new Set();
  const cons = [];
  page.on('console', (m) => {
    const t = m.text();
    if (m.type() === 'error' || m.type() === 'warning' || t.includes('[fullReport]')) {
      cons.push(t.slice(0, 400));
      if (m.type() === 'error' && m.location && m.location().url) {
        cons.push('LOC ' + m.location().url.slice(-60) + ':' + (m.location().lineNumber ?? ''));
      }
    }
  });
  page.on('pageerror', (e) => cons.push('PAGEERROR ' + String(e).slice(0, 200)));

  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  await page.getByRole('button', { name: 'Daniel (Agricultor)' }).click().catch(() => {});
  await sleep(5000);
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  await sleep(4000);

  let dl = null;
  try {
    const promise = page.waitForEvent('download', { timeout: 200000 });
    await page.locator('[data-testid="export-full-report"]').first().click();
    const poller = (async () => {
      for (let i = 0; i < 190; i++) {
        await sleep(1000);
        const txt = await page
          .evaluate(() => {
            const el = document.querySelector('[data-rht-toaster]');
            return el ? el.innerText : '';
          })
          .catch(() => '');
        if (txt) {
          seen.add(txt.replace(/\s+/g, ' ').slice(0, 300));
        }
        const html = await page
          .evaluate(() => {
            const el = document.querySelector('[data-rht-toaster]');
            return el ? el.innerHTML.slice(0, 700) : '';
          })
          .catch(() => '');
        if (html && html.includes('not iterable')) seen.add('HTML:' + html);
        if (seen.size && [...seen].some((s) => /descargado|No pude|No hay datos|Sin datos|Error/i.test(s))) {
          await sleep(5000);
          return 'toast-final';
        }
      }
      return 'timeout';
    })();
    const winner = await Promise.race([promise.then((d) => ({ d })), poller.then((w) => ({ w }))]);
    if (winner && winner.d) dl = winner.d.suggestedFilename();
    t('descarga', !!dl, dl || 'sin descarga');
    t('toasts vistos', seen.size > 0, [...seen].join(' || ') || '(ninguno)');
    t('console', true, cons.filter((c) => c.includes('fullReport') || c.includes('at ')).slice(0, 4).join(' ||| ') || cons.slice(-4).join(' ||| ') || '(sin errores)');
  } catch (e) {
    t('descarga', false, String(e).slice(0, 200));
    t('toasts vistos', seen.size > 0, [...seen].join(' || ') || '(ninguno)');
  }

  console.log('CONSFULL ' + JSON.stringify(cons, null, 1));
  console.log('PROBE ' + JSON.stringify(out, null, 2));
  return out;
}
