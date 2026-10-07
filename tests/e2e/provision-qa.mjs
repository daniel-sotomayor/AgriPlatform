#!/usr/bin/env node
/**
 * Provisiona la cuenta QA de producción (tests contra Render tras el
 * endurecimiento de seguridad: las cuentas demo quedan desactivadas y el
 * build ya no muestra los botones de acceso rápido).
 *
 * Uso (una sola vez, ANTES de hacer merge a main):
 *   node tests/e2e/provision-qa.mjs
 *
 * Qué hace:
 *   1. Lee/crea las credenciales QA en tests/e2e/.env.qa (gitignored).
 *      Si no existe contraseña, genera una fuerte y la guarda ahí.
 *   2. Registra la cuenta en producción (POST /auth/register).
 *   3. Copia las parcelas de la cuenta demo Daniel (solo accesible mientras
 *       el despliegue viejo siga activo) para que el informe PDF tenga datos.
 *       Si Daniel ya no está accesible, crea una parcela de ejemplo.
 *   4. Verifica login + parcelas de la cuenta QA.
 *
 * Las credenciales también pueden venir por entorno: QA_EMAIL / QA_PASSWORD.
 */
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ENV_FILE = path.join(here, '.env.qa');
const API = process.env.QA_API_URL || 'https://agriplatform-api.onrender.com/api/v1';
const DEMO = { email: 'daniel@agriplatform.com', password: 'Daniel.123' };

const log = (...a) => console.log('[provision-qa]', ...a);
const fail = (...a) => {
  console.error('[provision-qa] ERROR:', ...a);
  process.exit(1);
};

function readFileCreds() {
  const out = {};
  if (!existsSync(ENV_FILE)) return out;
  for (const line of readFileSync(ENV_FILE, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return out;
}

function writeFileCreds(creds) {
  const body =
    '# Credenciales de la cuenta QA de producción (GITIGNORED — no commitear).\n' +
    '# Usadas por tests/e2e/check-prod-* vía tests/e2e/_creds.mjs\n' +
    `QA_EMAIL=${creds.email}\n` +
    `QA_PASSWORD=${creds.password}\n`;
  writeFileSync(ENV_FILE, body, { mode: 0o600 });
}

function genPassword() {
  // política del gateway: >=8 con letra y dígito
  return `Qa${randomBytes(8).toString('hex')}9`;
}

async function call(pathname, opts = {}, token = null) {
  const r = await fetch(API + pathname, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : ''),
      ...(opts.headers || {}),
    },
  });
  let body = null;
  try {
    body = await r.json();
  } catch {
    /* sin body */
  }
  return { status: r.status, body };
}

async function login(creds) {
  const r = await call('/auth/login', { method: 'POST', body: JSON.stringify(creds) });
  if (r.status >= 300) return null;
  return r.body?.access_token || null;
}

const PARCEL_FIELDS = [
  'name',
  'geometry',
  'crop_id',
  'soil_type',
  'irrigation_method',
  'elevation_m',
  'slope_percent',
];

async function main() {
  const file = readFileCreds();
  const email = process.env.QA_EMAIL || file.QA_EMAIL;
  let password = process.env.QA_PASSWORD || file.QA_PASSWORD;

  if (!email) fail('Falta QA_EMAIL (entorno o tests/e2e/.env.qa)');
  if (!password) {
    password = genPassword();
    writeFileCreds({ email, password });
    log(`Contraseña QA generada y guardada en ${ENV_FILE}`);
  }
  const creds = { email, password };
  log(`Cuenta QA: ${email}`);

  // 1. alta
  const reg = await call('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password, full_name: 'QA Automation' }),
  });
  if (reg.status === 201) log('cuenta registrada en producción');
  else if (reg.status === 409) log('la cuenta ya existía (ok)');
  else fail(`register → ${reg.status} ${JSON.stringify(reg.body)}`);

  // 2. login QA
  const qaToken = await login(creds);
  if (!qaToken) fail('login de la cuenta QA falló (¿credenciales malas o rate limit?)');
  log('login QA ok');

  // 3. parcelas
  let parcels = (await call('/parcels', {}, qaToken)).body || [];
  if (!Array.isArray(parcels)) parcels = [];
  log(`parcelas QA actuales: ${parcels.length}`);

  if (parcels.length === 0) {
    const demoToken = await login(DEMO);
    if (demoToken) {
      const demoParcels = (await call('/parcels', {}, demoToken)).body || [];
      log(`parcelas de Daniel (demo): ${demoParcels.length} → copiando…`);
      for (const p of demoParcels) {
        const dto = {};
        for (const k of PARCEL_FIELDS) if (p[k] !== undefined) dto[k] = p[k];
        const res = await call('/parcels', { method: 'POST', body: JSON.stringify(dto) }, qaToken);
        log(`  copiada "${dto.name}" → ${res.status}`);
      }
    } else {
      log('Daniel no es accesible (despliegue ya endurecido): creo una parcela de ejemplo');
      const sample = {
        name: 'Parcela QA',
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [-70.05, 8.55],
              [-70.04, 8.55],
              [-70.04, 8.56],
              [-70.05, 8.56],
              [-70.05, 8.55],
            ],
          ],
        },
        crop_id: 'corn',
        soil_type: 'franco',
        irrigation_method: 'goteo',
        elevation_m: 250,
        slope_percent: 3,
      };
      const res = await call('/parcels', { method: 'POST', body: JSON.stringify(sample) }, qaToken);
      log(`  parcela ejemplo → ${res.status}`);
    }
  }

  // 4. verificación final
  const token2 = await login(creds);
  if (!token2) fail('re-login falló');
  const final = (await call('/parcels', {}, token2)).body || [];
  const n = Array.isArray(final) ? final.length : 0;
  const profile = await call('/auth/profile', {}, token2);

  if (n === 0) fail('la cuenta QA quedó sin parcelas: los checks de informe fallarían');
  log(`OK: cuenta QA con ${n} parcela(s), profile=${profile.status}`);
  log(`Recuerda: tests/e2e/.env.qa contiene QA_EMAIL/QA_PASSWORD (gitignored).`);
}

main().catch((e) => fail(String(e)));
