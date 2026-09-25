#!/usr/bin/env node
/**
 * Runner E2E (Playwright) para AgriPlatform.
 *
 * Uso:
 *   npm run test:e2e              → todas las suites en orden (01..06)
 *   npm run test:e2e -- 01        → solo suites cuyo nombre contiene "01"
 *   npm run test:e2e -- 03 04     → varias suites filtradas
 *
 * Requisitos (levantados en otra terminal):
 *   - Frontend:  http://localhost:5173   (npm run dev -w agri-platform-web)
 *   - Gateway:   http://localhost:3000   (npm run start:dev -w @agricultural-platform/api-gateway)
 *   - Advisory:  http://localhost:3012   (npm run start:dev -w ms-advisory)
 *   - Clima/ET/Hidro (suites 01/02/05): npm run docker:up o servicios python locales
 *
 * Sale con código != 0 si alguna aserción falla (útil para CI).
 */
import { chromium } from 'playwright';
import { readdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const filters = process.argv.slice(2);

const files = (await readdir(here))
  .filter((f) => /^\d+.*\.mjs$/.test(f))
  .filter((f) => filters.length === 0 || filters.some((x) => f.includes(x)))
  .sort();

if (files.length === 0) {
  console.error('No se encontraron suites E2E con los filtros dados.');
  process.exit(2);
}

const browser = await chromium.launch();
let totalPass = 0;
let totalFail = 0;
const report = [];

for (const file of files) {
  const mod = await import(pathToFileURL(path.join(here, file)).href);
  const run = mod.default;
  if (typeof run !== 'function') {
    console.error(`✗ ${file}: no exporta run(page, ui) por defecto`);
    totalFail += 1;
    continue;
  }
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.on('pageerror', (err) => console.error(`  [pageerror ${file}] ${err.message}`));
  let results;
  try {
    const ret = await run(page, {});
    results = Array.isArray(ret) ? ret : Array.isArray(ret?.results) ? ret.results : [];
    if (results.length === 0) {
      results = [{ name: 'SUITE: no devolvió resultados', ok: false, info: String(ret?.summary ?? ret).slice(0, 200) }];
    }
  } catch (err) {
    results = [{ name: 'SUITE: no lanzó excepción', ok: false, info: String(err).slice(0, 300) }];
  }
  await context.close();

  const pass = results.filter((r) => r.ok).length;
  const fail = results.length - pass;
  totalPass += pass;
  totalFail += fail;
  report.push({ file, pass, fail, results });
}

await browser.close();

for (const { file, pass, fail, results } of report) {
  const status = fail === 0 ? '✓' : '✗';
  console.log(`\n${status} ${file}  (${pass} ok, ${fail} fallos)`);
  for (const r of results) {
    const mark = r.ok ? '  ✓' : '  ✗';
    const info = r.info ? `  — ${r.info}` : '';
    console.log(`${mark} ${r.name}${info}`);
  }
}

console.log(`\n═══ E2E TOTAL: ${totalPass} aserciones OK, ${totalFail} fallos ═══`);
process.exit(totalFail > 0 ? 1 : 0);
