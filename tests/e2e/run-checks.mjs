#!/usr/bin/env node
/**
 * Runner para la batería de verificación tests/e2e/check-*.mjs
 * (los scripts `01..06` oficiales siguen en `npm run test:e2e` → runner.mjs).
 *
 * Uso (desde la raíz del repo):
 *   node tests/e2e/run-checks.mjs                 # todos los check-*
 *   node tests/e2e/run-checks.mjs check-prod      # solo los que contienen "check-prod"
 *   node tests/e2e/run-checks.mjs check-env check-stats
 *   node tests/e2e/run-checks.mjs --viewport 390x844 check-prod-dark
 *
 * Los scripts *-prod* apuntan a Render; el resto a localhost:5173 (vite dev).
 * Salida: resumen por script + total; código de salida != 0 si hay fallos.
 */
import { chromium } from 'playwright';
import { readdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);

let viewport = { width: 1280, height: 900 };
const vpIdx = argv.indexOf('--viewport');
if (vpIdx !== -1 && argv[vpIdx + 1]) {
  const [w, h] = argv[vpIdx + 1].split('x').map(Number);
  if (w && h) viewport = { width: w, height: h };
  argv.splice(vpIdx, 2);
}
const filters = argv.filter((a) => !a.startsWith('--'));

const files = (await readdir(here))
  .filter((f) => /^check-.*\.mjs$/.test(f))
  .filter((f) => filters.length === 0 || filters.some((x) => f.includes(x)))
  .sort();

if (files.length === 0) {
  console.error('Ningún script check-* coincide con los filtros dados.');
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
    console.error(`✗ ${file}: no exporta run(page) por defecto`);
    totalFail += 1;
    continue;
  }
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err.message || err).slice(0, 160)));
  let results;
  try {
    const ret = await run(page);
    results = Array.isArray(ret) ? ret : Array.isArray(ret?.results) ? ret.results : [];
    if (results.length === 0) {
      results = [{ name: 'SUITE: sin resultados', ok: false, info: String(ret?.summary ?? ret).slice(0, 200) }];
    }
  } catch (err) {
    results = [{ name: 'SUITE: excepción', ok: false, info: String(err).slice(0, 300) }];
  }
  await context.close();

  const pass = results.filter((r) => r.ok).length;
  const fail = results.length - pass;
  totalPass += pass;
  totalFail += fail;
  report.push({ file, pass, fail, results, pageErrors });
}

await browser.close();

for (const { file, pass, fail, results, pageErrors } of report) {
  const status = fail === 0 ? '✓' : '✗';
  console.log(`\n${status} ${file}  (${pass} ok, ${fail} fallos)`);
  for (const r of results) {
    const mark = r.ok ? '  ✓' : '  ✗';
    const info = r.info ? `  — ${String(r.info).slice(0, 200)}` : '';
    console.log(`${mark} ${r.name}${info}`);
  }
  if (pageErrors?.length) console.log(`  [pageerror] ${pageErrors.join(' | ')}`);
}

console.log(`\n═══ CHECKS TOTAL: ${totalPass} aserciones OK, ${totalFail} fallos ═══`);
process.exit(totalFail > 0 ? 1 : 0);
