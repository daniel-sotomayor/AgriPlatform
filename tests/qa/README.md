# QA local (scripts de sesión)

Scripts de verificación creados durante el desarrollo, ejecutados con
browser-automation contra **vite dev (localhost:5173)** — casi todos con la
API mockeada vía `page.route`. Son material de depuración desechable:
**no se versionan** (están en `.gitignore`; el respaldo de la sesión quedó
en el historial de git) y solo existen en la máquina donde se crearon.

La QA oficial del proyecto vive en `tests/e2e/`:

| Qué | Cómo |
|---|---|
| Suites e2e (01–06) contra local | `npm run test:e2e` |
| Batería `check-*` (local y producción) | `node tests/e2e/run-checks.mjs [filtros]` |
| Cuenta QA de producción | `tests/e2e/.env.qa` (gitignored) + `node tests/e2e/provision-qa.mjs` |

Uso de estos scripts locales (desde la raíz del repo, con `npm run dev` en
`apps/web` activo):

```bash
node <ruta-a-browser.mjs> http://localhost:5173 --script tests/qa/qa-fasef.mjs --timeout 120000
```

Los PNG que generan (`qa-*.png`, `prod-*.png`) se guardan en el directorio
temporal del sistema y **no** se versionan.
