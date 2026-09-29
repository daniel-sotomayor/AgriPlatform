# QA local (scripts de sesión)

Scripts de verificación creados durante el desarrollo, ejecutados con el
runner de browser-automation contra **vite dev (localhost:5173)** — casi
todos con la API mockeada vía `page.route` (este entorno no tiene
Postgres local). Se conservan aquí como respaldo/evidencia de las
iteraciones; los e2e oficiales contra **producción** viven en
`tests/e2e/`.

Uso (desde la raíz del repo, con `npm run dev` en `apps/web` activo):

```bash
node <ruta-a-browser.mjs> http://localhost:5173 --script tests/qa/qa-fasef.mjs --timeout 120000
```

| Grupo | Scripts |
|---|---|
| Fase F / pagos | `qa-fasef.mjs` (checkout cripto 16/16), `qa-settings.mjs`, `qa-register-plan.mjs` |
| Modo oscuro | `qa-dark-mode.mjs` |
| Login / Google | `qa-login*.mjs`, `qa-google-debug.mjs`, `qa-phone-dropdown.mjs` |
| Landing / portales | `qa-landing*.mjs`, `qa-portal-v*.mjs`, `scroll-reveal.mjs` |
| Depuración / probes | `probe-*.mjs`, `debug-*.mjs`, `repro-*.mjs`, `find403.mjs`, `check-geo*.mjs`, … |

Los PNG que generan (`qa-*.png`, `prod-*.png`) se guardan en el
directorio temporal del sistema y **no** se versionan.
