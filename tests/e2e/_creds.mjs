/**
 * Credenciales y login para los scripts de QA en producción.
 *
 * En producción las cuentas demo están DESACTIVADAS (endurecimiento 2026-10)
 * y el build no muestra los botones de acceso rápido, así que los scripts
 * usan la cuenta QA dedicada:
 *
 *   tests/e2e/.env.qa        (gitignored)  →  QA_EMAIL=... / QA_PASSWORD=...
 *   o variables de entorno   QA_EMAIL / QA_PASSWORD
 *
 * En desarrollo local no hace falta nada: si el botón demo está visible se
 * usa él (mismo comportamiento de siempre) y, si no, cae a las credenciales
 * demo (solo sirven contra un gateway local con NODE_ENV != production).
 */
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Ruta portable para capturas de pantalla (antes rutas absolutas de Windows,
 * que en Linux creaban una carpeta literal "C:/" en el repo).
 */
export function shot(name) {
  return path.join(tmpdir(), 'agriplatform-shots', name);
}

const here = path.dirname(fileURLToPath(import.meta.url));

const fileCreds = (() => {
  const out = {};
  try {
    const raw = readFileSync(path.join(here, '.env.qa'), 'utf8');
    for (const line of raw.split('\n')) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!m) continue;
      out[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch {
    /* sin .env.qa → fallback */
  }
  return out;
})();

export function qaCreds() {
  return {
    email: process.env.QA_EMAIL || fileCreds.QA_EMAIL || 'daniel@agriplatform.com',
    password: process.env.QA_PASSWORD || fileCreds.QA_PASSWORD || 'Daniel.123',
  };
}

/**
 * Login en la UI: clic en el botón demo si existe (dev) o relleno del
 * formulario con las credenciales QA (build de producción).
 * Deja la sesión iniciada y espera 5 s como el resto de scripts.
 */
export async function loginQuick(page, sleep) {
  const s = sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));
  const demo = page.getByRole('button', { name: 'Daniel (Agricultor)' });
  if ((await demo.count().catch(() => 0)) > 0) {
    await demo.first().click().catch(() => {});
    await s(5000);
    return 'demo';
  }
  const { email, password } = qaCreds();
  await page.fill('input[type="email"]', email).catch(() => {});
  await page.fill('input[type="password"]', password).catch(() => {});
  await page.click('button[type="submit"]').catch(() => {});
  await s(5000);
  return 'form';
}

/**
 * Reintento ante 429 (rate limiting del gateway): espera 65 s y reintenta.
 * Útil en la batería de prod, donde varios scripts comparten la misma IP.
 */
export async function callWithRetry(fn, { tries = 3, waitMs = 65_000 } = {}) {
  let res;
  for (let i = 0; i < tries; i++) {
    res = await fn();
    if (res?.status !== 429) return res;
    if (i < tries - 1) await new Promise((r) => setTimeout(r, waitMs));
  }
  return res;
}
