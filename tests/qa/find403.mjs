const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function run(page) {
  const found = [];
  page.on('response', (r) => { if (r.status() === 403) found.push(r.url()); });
  await page.goto('http://localhost:5173/login', {waitUntil:'domcontentloaded'});
  await sleep(4000);
  await page.goto('http://localhost:5173/parcels', {waitUntil:'domcontentloaded'});
  await sleep(4000);
  return [{name:'403s', ok:true, info: found.join(' | ') || 'ninguno'}];
}
