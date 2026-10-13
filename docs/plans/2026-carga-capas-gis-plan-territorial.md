# Plan: Carga de capas GIS (QGIS/ArcGIS) en el Plan Territorial — Plan Empresas

> **Estado:** propuesta futura · **No implementado**
> **Fecha:** 2026-10-09
> **Fase propuesta:** Fase G (G1–G6)
> **Público:** empresas e instituciones (plan **Business**, $29/mes)
> **Prioridad:** alta (diferenciador clave del plan Empresas)

---

## 1. Objetivo

Que las empresas e instituciones puedan **subir de una vez una capa territorial**
ya existente —un archivo **GeoPackage (.gpkg) de QGIS, shapefile de ArcGIS,
GeoJSON, KML**— con todas sus parcelas/predios, en lugar de dibujar
**parcela por parcela** en el mapa. La capa importada:

- se convierte en las **parcelas** del usuario (o en una capa propia del Plan
  Territorial),
- se previsualiza en el **mapa**,
- entra en la **zonificación multi-criterio** del Plan Territorial,
- y queda **gestionable** (capas: activar/ocultar/exportar/eliminar).

**Ejemplo real disponible:** `capas26082026 (1) (1).gpkg` (485 MB, GeoPackage =
SQLite) en la raíz del proyecto — hoy **sin trackear y fuera de `.gitignore`**
(riesgo de commit accidental; añadir `*.gpkg`).

---

## 2. Estado actual (lo que hay y lo que falta)

### 2.1 Plan Territorial hoy

| Pieza | Archivo | Estado |
|---|---|---|
| Servicio de cálculo | `services/ms-planning/` (FastAPI, SCIP-005, puerto 8015) | `POST /planning/rank` y `/planning/ahp` — zonificación multi-criterio (agua/suelo/clima/pendiente/mercado) |
| Entrada del cálculo | `app/schemas/planning.py` L29-41 | `ParcelIn` solo recibe **centroide** (`lat/lon`), **máx. 50 parcelas**, sin geometría |
| Página web | `apps/web/src/pages/TerritorialPlanningPage.tsx` (825 líneas) | sliders de pesos, tarjetas de zonas, radar, barras, "Módulo 5" — **NO tiene mapa ni carga de archivos** |
| Parcelas | `services/api-gateway/src/database/parcel.entity.ts` | `geometry: jsonb` (GeoJSON), **una a una** via `POST /parcels` |
| Creación UI | `apps/web/src/pages/ParcelsPage.tsx` L226-360 | modal + `PolygonDrawMap` (dibujo vértice a vértice) |
| Cálculo de área | `parcels.service.ts` L116-138 | Shoelace manual (no PostGIS) |
| Dibujo/mapa | `components/maps/PolygonDrawMap.tsx`, `MapView.tsx` | Leaflet + tiles Esri; `L.geoJSON` listo para renderizar |

### 2.2 Gaps detectados (investigación de código)

1. **Cero infraestructura de upload**: no hay `multer`/`FileInterceptor`, S3, ni
   `<input type="file">` en ningún sitio (solo **exportación** CSV/Excel/GeoJSON).
2. **Cero parsing GIS**: no hay `turf`/`wkx`/`proj4` (JS) ni
   `shapely`/`geopandas`/`fiona`/`gdal` (Python). Único excepción:
   `rasterio` en `ms-crop-health`.
3. **PostGIS instalado pero no usado**: `docker-compose` usa imagen
   `postgis/postgis:16` e `infra/init-scripts/` crea `agricultural.parcels` con
   `geometry GEOMETRY(POLYGON,4326)` + índice GIST… pero **la app usa la tabla
   `parcels` de TypeORM con `jsonb`** (deuda abierta: README L305-308
   *"`POST/PUT /parcels` no valida la geometría"*).
4. **Sin guard de plan**: `users.plan` es solo un string (`free|pro|business`);
   **no existe ningún guard de features** (`RolesGuard` existe pero sin usar).
   El Plan Territorial está **accesible para todos** hoy, pese a que la wiki
   (`06-suelos-y-plan-territorial.md` L44) dice *"disponible en plan Empresarial"*.
5. **Sin modelo de organización/equipo**: `org_id` no existe (el plan business
   hoy solo desbloquea features, no multi-cuenta).

### 2.3 Modelos de planes

- `apps/web/src/lib/plans.ts` L40-53: plan **business** ($29) → *"Planificación
  territorial"*, *"Multiusuario y roles"*, *"Acceso a API"*, *"Gestor dedicado"*.
- Backend: `payment-intents.service.ts` `PLAN_AMOUNTS = {pro: 9, business: 29}`.

---

## 3. Alcance de formatos (Fase G2)

| Formato | Extensión | Soporte propuesto | Prioridad |
|---|---|---|---|
| **GeoPackage (QGIS/ArcGIS)** | `.gpkg` | lectura nativa (SQLite) | **1** (ejemplo real en el repo) |
| **GeoJSON** | `.geojson`/`.json` | parsing directo | **1** (ya se usa internamente) |
| **Shapefile (zip)** | `.zip` → `.shp/.dbf/.shx/.prj` | `fiona`/`pyogrio` | **2** (formato ArcGIS clásico) |
| **KML/KMZ** | `.kml`/`.kmz` | `fiona`/GDAL | 3 |
| **GeoPackage con varias capas** | `.gpkg` multi-tabla | listar capas → elegir cuál importar | **2** (típico en archivos de empresa) |

**Límites:** archivo ≤ 100 MB (el de ejemplo mide 485 MB → ver §7 Riesgos;
aceptar hasta 100 MB y pedir recorte/segmentación si supera; el límite es
configurable por env var), máx. **2.000 polígonos** por importación inicial.

---

## 4. Arquitectura propuesta

```
Frontend (TerritorialPlanningPage / nueva "Capas" page)
   │  FormData (archivo + nombre capa + opciones)
   ▼
POST /api/v1/planning/layers/upload          ← api-gateway (NestJS, JWT + PlanGuard)
   │  multer (FileInterceptor) en memoria o disco temporal
   │  valida extensión + tamaño + firma binaria
   ▼
POST /internal/gis/parse  →  NEW ms-gis (FastAPI, puerto 8016)
   │  Python: geopandas/pyogrio/fiona (GDAL) → GeoJSON normalizado a EPSG:4326
   │  por capa: features + atributos + bbox + CRS de origen + advertencias
   ▼
api-gateway: crea/actualiza capa + parcelas asociadas (bulk)
   │  transacción: valida geometrías, calcula area_ha, guarda en jsonb
   ▼
Frontend: preview en MapView (L.geoJSON) → confirmar importación
```

**¿Por qué un servicio Python nuevo (`ms-gis`) y no todo en el gateway?**

- El parsing GIS (GDAL/geopandas) es pesado y con dependencias nativas → no
  conviene en el contenedor NestJS.
- Sigue el **patrón de los 11 microservicios** (FastAPI, `/health` con id de
  agente, bloque en `docker-compose.yml` + `render.yaml`, cliente axios en
  `api.ts`): documentado en `README.md` L1407-1439.
- Alternativa mínima (si se quiere empezar sin servicio nuevo): en el gateway
  parsear **solo `.geojson`** (JSON puro, sin dependencias) con `multer` +
  validación a mano, y delegar `.gpkg`/`.shp` al `ms-gis` en la Fase G2.

### 4.1 Modelo de datos nuevo

```sql
-- capas subidas (una capa = 1 archivo, N parcelas/features)
CREATE TABLE IF NOT EXISTS "layers" (
  "id"          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id"     varchar(64) NOT NULL,
  "name"        varchar(255) NOT NULL,
  "source_file" varchar(512),            -- nombre original .gpkg
  "format"      varchar(10),             -- gpkg | geojson | shapefile | kml
  "crs_origin"  varchar(32),             -- ej. EPSG:3116 (MAGNA-SIRGAS)
  "feature_count" integer,
  "bbox"        jsonb,
  "status"      varchar(20) DEFAULT 'imported',  -- parsing | ready | error
  "warnings"    jsonb,                   -- polígonos inválidos, reproyecciones...
  "created_at"  timestamptz DEFAULT now()
);
-- + columna "layer_id" nullable en "parcels" para vincular parcelas importadas
ALTER TABLE "parcels" ADD COLUMN IF NOT EXISTS "layer_id" uuid;
```

DDL idempotente en `ensure-indexes.service.ts` (patrón Fase D1) + actualizar su
spec.

### 4.2 Gating por plan (`PlanGuard`)

Nuevo `services/api-gateway/src/auth/plan.guard.ts`:

- Lee `user.plan` (y `plan_expires_at`, respetando la degradación a `free` que ya
  hace `validateUser()` L626-633).
- Decorador `@RequirePlan('business')` sobre:
  - `POST /planning/layers/upload`
  - `GET /planning/layers`
  - y sobre los endpoints de Plan Territorial hoy abiertos
    (`planningAPI.rank` cuando venga de la página territorial).
- Devuelve `403 {code:'PLAN_REQUIRED'}` → el frontend muestra paywall
  ("Planificación territorial disponible en Empresas").

> **Nota:** hoy el cálculo `rank` se llama desde el frontend **directo a
  `ms-planning`** (sin pasar por el gateway, patrón de `api.ts` L93-105).
  Para poder exigir plan hay que **enrutar ese llamado por el gateway**
  (o validar el JWT en ms-planning con `JWKS`/verificación de firma — más
  complejo). Recomendación: **proxy del gateway** para las rutas de planning.

---

## 5. Fases de implementación

### Fase G1 — Upload + validación (gateway) · *3–4 días*
- `multer`/`FileInterceptor` en `planning.controller.ts` (o módulo `layers`):
  `POST /api/v1/planning/layers/upload`, límite de tamaño por env var,
  validación de extensión **y de firma binaria** (`SQLite\0` para `.gpkg`,
  `{` para GeoJSON — evitar renombres maliciosos).
- Almacenamiento temporal en disco (`/tmp` en Render; efímero → procesar y borrar).
- Entidad `Layer` + `layer_id` en `parcels` + DDL idempotente.
- `PlanGuard` + `@RequirePlan('business')` en el upload.
- Tests: subida válida/inválida, tamaño, extensión, 403 en plan free.
- `.gitignore`: `*.gpkg`, `*.shp`, `*.zip` de datos.

### Fase G2 — `ms-gis`: parser de formatos · *4–6 días*
- Nuevo servicio `services/ms-gis/` (FastAPI, puerto 8016, SCIP-006):
  - `POST /parse` (archivo) → lista de capas/features GeoJSON (EPSG:4326),
  - `GET /health`.
  - `requirements.txt`: `geopandas`, `pyogrio` (o `fiona`), `pyproj`;
    para `.gpkg` basta `pyogrio`/`sqlite3` (estándar de Python, el .gpkg es SQLite).
  - **Reproyección a EPSG:4326** con `pyproj` (los .gpkg de empresas suelen estar
    en CRS nacional p. ej. EPSG:3116/4326).
  - Validación con `shapely`: anillos cerrados, auto-intersección, orden de anillo
    exterior → mueve inválidos a `warnings`, no rompe la importación.
  - `docker-compose.yml` + `render.yaml` (bloque nuevo, patrón ms-planning) +
    cliente en `api.ts` + `serviceStatus.ts` + `vite-env.d.ts`.
- Tests pytest: gpkg de ejemplo (recortado), geojson, shapefile zip, reproyección,
  geometría inválida.

### Fase G3 — Importación masiva a parcelas · *2–3 días*
- `POST /planning/layers/:id/confirm` → crea parcelas en bulk (transacción):
  - `name` desde atributo configurable (campo del shapefile, ej. `NOMBRE_PREDIO`),
  - `area_ha` calculado (pasar a cálculo geodésico si hay PostGIS, ver §6),
  - `user_id` del JWT, `layer_id` vinculado.
- Lote asíncrono si > 500 features (job corto con estado `parsing → ready`).
- Reutilizar el límite/marketing de "parcelas ilimitadas" del plan pro/business
  (el de free, 3, sigue sin estar implementado en backend — ver §8).

### Fase G4 — Frontend: subir, previsualizar, gestionar · *4–5 días*
- UI en `TerritorialPlanningPage.tsx` (o nueva pestaña **"Capas"**):
  - dropzone (arrastrar `.gpkg`), progreso, resultado con conteo de features +
    `warnings` (ej. "12 polígonos con anillo abierto se omitieron").
  - **Preview en mapa**: nueva pestaña con Leaflet (`MapView` ya soporta
    `L.geoJSON`) antes de confirmar (checkbox de selección múltiple de features).
  - Tras confirmar: capa aparece en **lista de capas** (activar/ocultar/
    renombrar/exportar GeoJSON/eliminar con confirmación).
  - **Paywall**: si no es `business`, el dropzone muestra tarjeta de upgrade
    (usar `PlanPicker`/`CheckoutPage` existentes con `paymentsAPI.createIntent('business')`).
- Conectar el Plan Territorial a las capas importadas: alimentar `rank()` con los
  centroides de las features seleccionadas (hoy `parcelCentroid()` L178-195 ya
  calcula centroides de Polygon/MultiPolygon — **reutilizable tal cual**).

### Fase G5 — PostGIS (habilitador, opcional pero recomendado) · *4–6 días*
- Migrar `parcels.geometry` de `jsonb` → `geometry(Geometry,4326)` + índice GIST
  (la extensión ya está creada en Docker; en prod ejecutar `CREATE EXTENSION`).
- Validación real (`ST_IsValid`), área con `ST_Area::geography` (sustituye el
  Shoelace de `parcels.service.ts` L116-138), índice espacial para bbox.
- DDL idempotente + migración de datos existentes (`UPDATE ... ST_GeomFromGeoJSON`).
- **Decisión:** G5 puede ir después de G1–G4 con jsonb, pero hacerlo antes simplifica
  G3 (validación) y el futuro G6 (consultas espaciales).

### Fase G6 — Funcionalidades "tipo QGIS" (iterativas) · *continuo*
- **Tabla de atributos** de la capa (sortable, filtrable, edición de campos).
- **Símbolos/estilo por atributo** (color por uso de suelo, opacidad, etiquetas —
  capa de GeoJSON con `style` function en Leaflet).
- **Herramientas espaciales**: medición de distancias/áreas, selección por
  rectángulo/círculo, buffer básico (turf.js en cliente o PostGIS en servidor).
- **Consultas espaciales**: "parcelas dentro de radio de 2 km de X".
- **Exportación de la capa editada**: GeoJSON/GeoPackage (`ogr2ogr` en ms-gis).
- **Edición de geometría**: mover vértice/simplificar (extender `PolygonDrawMap`).

---

## 6. Decisiones abiertas a resolver al implementar

1. **Parsear `.gpkg` en el gateway o en `ms-gis`** → recomendado `ms-gis` (GDAL
   pesado). Solo GeoJSON podría hacerse en el gateway para un MVP mínimo.
2. **PostGIS sí/no** → recomendado **sí** (G5), ya que la imagen Docker ya lo trae;
   habilita validación y consultas de G6.
3. **Multiusuario/org**: el plan business promete "multiusuario y roles" pero no
   existe `org_id`. Si se quiere subir capas "de la empresa" y compartirlas entre
   usuarios, añadir `organizations` + `org_id` en `users`/`layers` (alcance aparte).
4. **Almacenamiento de archivos**: temporal (procesar y borrar) para MVP; si se
   quiere conservar el .gpkg original, valorar S3/Backblaze (Render no incluye
   storage en free).

---

## 7. Riesgos

| Riesgo | Mitigación |
|---|---|
| Archivos enormes (el de ejemplo: 485 MB) | Límite configurable (100 MB default), streaming/multiparte, avisar al usuario; para capas grandes, pedir exportar solo el área de interés desde QGIS |
| CRS desconocidos o mal declarados en el archivo | Reproyección con `pyproj` + advertencia en `warnings` si se asume 4326 |
| Geometrías inválidas (típico en shapefiles viejos) | `shapely.make_valid`/omitir + reporte de incidencias, nunca romper la importación |
| GDAL/geopandas pesados en Render free (RAM) | Servicio propio con `PIP_NO_CACHE_DIR`, límite de features, worker único; probar con archivo recortado en CI |
| Exponer el plan Territorial sin guard | PlanGuard (G1) **antes** de promocionar la feature |
| Abuso de upload (almacenamiento/CPU) | Throttler + límite por usuario/día + validación de firma binaria |
| Commit accidental del .gpkg de 485 MB | `*.gpkg` en `.gitignore` (inmediato, en G1) |

---

## 8. Fuera de alcance (nota)

- El límite de **"hasta 3 parcelas"** del plan free es **solo texto de marketing**
  (`plans.ts` L19, wiki `09-planes-y-precios.md`) — **no está implementado en
  backend**. Si G1 introduce `PlanGuard`, valorar implementar también ese límite
  para coherencia.
- Modelo de organizaciones/multi-cuenta (org_id) — proyecto aparte.

---

## 9. Esfuerzo estimado

| Fase | Contenido | Estimación |
|---|---|---|
| G1 | Upload + Layer + PlanGuard + DDL + tests | 3–4 días |
| G2 | `ms-gis` (parseo gpkg/geojson/shp + reproyección) | 4–6 días |
| G3 | Importación masiva bulk | 2–3 días |
| G4 | Frontend (dropzone, preview mapa, gestión de capas, paywall) | 4–5 días |
| G5 | PostGIS (habilitador, opcional) | 4–6 días |
| G6 | Funcionalidades tipo QGIS (iterativo) | continuo |
| **MVP (G1–G4)** | subir → ver → importar → calcular | **13–18 días** |
| **MVP + PostGIS (G1–G5)** | | **17–24 días** |

---

## 10. Criterios de aceptación (MVP)

1. Usuario **business** sube un `.gpkg` (o GeoJSON) → ve preview con N polígonos
   en el mapa → confirma → sus parcelas aparecen en **Parcelas** y alimentan el
   **Plan Territorial**.
2. Usuario **free/pro** ve el dropzone con paywall de Empresas (403
   `PLAN_REQUIRED` si lo fuerza por API).
3. Archivo corrupto/extendido mal → error claro, sin 500, sin dejar archivos
   huérfanos.
4. Geometrías con errores → importa las válidas + lista de incidencias.
5. `*.gpkg` en `.gitignore`; tests backend + `ms-gis` en verde.

---

## 11. Incidencias de producción y hardening (post-G4)

Detectadas al validar en Render con el `.gpkg` real (485 MB, 532 169 features):

1. **OOM al subir .gpkg grandes** — `fetch` con `FormData`/`Blob` (y también
   con `ReadableStream` + `duplex:'half'`) bufferiza el archivo completo en
   RAM (medido: 555–631 MB de RSS para 485 MB) y la instancia free (512 MB)
   moría → 502/503 + reinicio (`server_failed`). **Solución:** el upload
   gateway → ms-gis va por `http.request` + `pipeline` (RSS plano: 126 MB).
2. **Cold start de ms-gis** — el plan free lo suspende a los ~15 min sin
   tráfico; el proxy devuelve 502 (HTML). Medido: **los requests salientes del
   propio api NO despiertan la instancia** (health → 502 instantáneo, 14
   intentos agotados), mientras un request externo al mismo dominio la despierta
   en ~30 s. Por eso `ensureGisAwake()` (`GET /health`, 14 × 10 s) y los
   reintentos con backoff `[10,15,20,25] s` solo ayudan cuando la instancia ya
   está activa o alguien externo inicia el wake. **Solución de fondo:**
   keep-alive externo (UptimeRobot/cron) apuntando a `GET /health` cada ≤10 min
   — ver §12.
3. **Cuelgues sin timeout** — `fetch` sin `AbortSignal` bloqueaba respuestas
   al usuario. **Solución:** export 60 s, upload 300 s (`req.setTimeout`),
   delete de archivo temporal fire-and-forget con 15 s.
4. **Red del entorno de pruebas → Render intermitente** — los E2E usan
   `curl --retry 6 --retry-all-errors`; los cortes a mitad de subida (000) no
   son reproducibles desde un entorno con red estable.

Verificado en prod: E2E API 25/25, E2E local 29/29, UI Playwright 11/11,
suite api-gateway 144 tests, `ms-gis` 18 pytest; sin `server_failed` desde el
fix de OOM.

---

## 12. Keep-alive de ms-gis (decisión: UptimeRobot)

El wake solo lo inicia tráfico **externo** (medido en prod). Opciones:

> **Decisión (2026-10-10): UptimeRobot** — monitor HTTP cada 5 min a
> `https://agriplatform-gis.onrender.com/health` (cuenta gratuita, hasta 50
> monitores). Al mantener la instancia activa, el pre-warm del api ve `200` al
> primer intento y el primer upload nunca falla.

| Opción | Coste | Cómo | Notas |
|---|---|---|---|
| **UptimeRobot** (recomendado) | $0 | Monitor HTTP a `https://agriplatform-gis.onrender.com/health`, intervalo 5 min | 50 monitores gratis; requiere crear la cuenta y añadir el monitor. Al despertar a la vez, el pre-warm del api ve 200 al primer intento. |
| **GitHub Actions cron** | ~0 (2000 min/mes free) | Workflow `schedule: cron '*/30 * * * *'` con `curl /health` | Repo privado consume minutos del plan; ~1440 min/mes con cadencia 30 min. Requiere mantenerlo siempre verde. |
| **Render paid ($7/mes)** | $7/mes | Eliminar suspensión | La opción más simple si el presupuesto lo permite; también mejora CPU/memoria. |
| Sin keep-alive | $0 | Confiar en el pre-warm | **Insuficiente:** el primer upload tras 15 min de inactividad falla con 502 (usuario ve error). |

---

## 13. Fase G7 — "la empresa solo sube la capa" (commit `bae2fa3`, desplegada 2026-10-11)

Objetivo: el usuario **no** crea parcelas a mano; sube su archivo (gpkg de
cualquier organismo, shapefile, GeoJSON…) y el sistema las incorpora como
parcelas con su identidad de origen.

### Alcance implementado

- **G7a Sub-capas**: el upload persiste `available_layers` (nombre, features,
  geometría, CRS, bbox). `GET :id/preview?layer=` cambia el preview a otra
  sub-capa del archivo y la UI la elige con clic (radio visual). El import
  respeta la sub-capa elegida (`confirm.layer`).
- **G7b Atributos**: `parcels.properties` guarda los campos originales del
  archivo (hasta 16 KB/feature); `layers.attribute_fields` lista los campos
  detectados. `parcels.layer_id/layer_name` dan el origen (la API de parcelas
  los adjunta).
- **G7c Import asíncrono hasta 50 000 features**: confirm **híbrido** —
  reserva atómica `status='importing'`, primer lote síncrono de 5000
  (valida polígonos, feedback inmediato) y si quedan features → 202
  `{status:'importing'}` + `runImportRemainder()` en background (lotes de
  5000 desde ms-gis con `offset`/`skip_features`). El frontend hace polling
  cada 2,5 s y muestra progreso; `DELETE`/`confirm` duermin mientras
  `importing` (409); reintento desde `error` borra parciales; stale recovery
  (`importing` + 10 min → `error` reintenable). **Nota operativa**: el job
  corre en memoria → el api debe quedarse en **1 sola instancia**.
- **G7d Gestión**: `PATCH :id` (renombrar/ocultar), ocultar quita la capa
  solo del **mapa** de Parcelas (el grid la sigue mostrando; badge "oculta"),
  `GET :id/export` descarga la capa como GeoJSON streaming (keyset uuid,
  backpressure). Parcelas importadas muestran badge `Capa: <nombre>`.
- **Env**: api `LAYER_MAX_FEATURES=50000`; gis `GIS_MAX_EXPORT_FEATURES=50000`.

### Validación (2026-10-11)

- Jest 159/159 · eslint 0 · tsc/vite web · pytest ms-gis 19/19.
- E2E local 61/61 y E2E **prod 55/55** (gpkg real 485 MB → 201 en 136 s;
  async 50k: confirm → importing → `imported` en 190 s → export 50k →
  delete 50000).
- UI Playwright 19/19 en local y en prod (sub-capa, import, renombrar,
  ocultar, exportar descarga, badge en Parcelas, aviso de capa oculta en el
  mapa, delete).

### Comportamiento observado a vigilar

- Un `GET /planning/layers` lanzado por el navegador **inmediatamente** tras
  un `PATCH hidden` puede servir estado stale ~2-4 s (medido: curl y proxy
  ven el estado nuevo al instante). Mitigado en UI con updates **optimistas**
  (la respuesta del propio PATCH confirma el estado) y un retry único a 4 s
  en ParcelasPage.

## 14. Fase G5 — PostGIS en parcels (commit `3f0c818`)

Migra `parcels.geometry` de `jsonb` a `geometry(Geometry,4326)` con validación
real y área geodésica. Solo api-gateway.

### Alcance

- **DDL idempotente** (`ensure-indexes.service.ts`): `CREATE EXTENSION IF NOT
  EXISTS postgis`; dos bloques `DO $$` condicionales (solo actúan si
  `format_type` del atributo es `jsonb` o `geometry` sin typmod): convierten
  con `USING ST_SetSRID(ST_GeomFromGeoJSON(geometry::text), 4326)`; índice
  `IDX_parcels_geometry_gist` (GIST). Si PostGIS falta, cada statement falla
  por separado (warn) y la app sigue en jsonb.
- **Entity** (`parcel.entity.ts`): `@Column({ type: 'geometry' })` **sin
  transformer**: TypeORM 1.1.1 mapea él solo el muelle — escribe
  `ST_GeomFromGeoJSON($n)::geometry` y lee `ST_AsGeoJSON(...)::json`, así que
  la app siempre ve/vende GeoJSON. (Intento previo con transformer `wkx`:
  rechazado — el driver generaba `ST_GeomFromGeoJSON` sobre el EWKT y
  PostGIS devolvía `unknown GeoJSON type`.)
- **Validación + área** (`parcels.service.ts`): `evaluateGeometry()` — una
  sola query `SELECT ST_IsValid(g), ST_IsValidReason(g),
  ST_Area(g::geography)/10000` sobre
  `ST_SetSRID(ST_GeomFromGeoJSON($1), 4326)`; `ST_IsValid=false` → 400 con el
  motivo; si la query falla por función/PostGIS ausente, fallback al cálculo
  planar previo (`calculateAreaHa`); cualquier otro error de la query → 400
  (geometría no parseable). Aplicado en `create` y en `update` (solo si viene
  `geometry`).
- **Import masivo** (`layers.service.ts`): `batchAreas()` calcula el área del
  lote (hasta 5000 features) con `unnest($1::jsonb[])` +
  `ST_Area(...::geography)/10000` en una sola query; si falla, mantiene el
  planar de `geo.ts`.
- **Migración de datos**: local migrada a mano con el mismo ALTER (5 filas,
  `ST_IsValid=t`); en prod (synchronize=false) la hace el DDL idempotente al
  arrancar esta versión. `geometry` era NOT NULL → se conserva.

### Validación (2026-10-13)

- Jest 166/166 · eslint 0 · tsc · nest build.
- E2E G5 local 13/13 (`/tmp/opencode/e2e-g5.sh`): área geodésica ≈ 1.00 ha en
  create y update, lectura GeoJSON (no hex), self-intersection → 400
  `Geometría inválida: Self-intersection…`, geometría malformada → 400,
  limpieza.
- Regresión E2E GIS local 61/61 (import async 50k con `batchAreas`).
- Con `logging:['query']` se verificó: INSERT `ST_GeomFromGeoJSON($n)::geometry`
  y SELECT `ST_AsGeoJSON(geometry)::json`.

### Incidente de despliegue y migración tolerante (2026-10-13)

El primer deploy falló en prod: el `ALTER ... USING ST_GeomFromGeoJSON`
revienta **entero** si una sola fila tiene GeoJSON malformado (hallado: una
parcela de prueba con `Polygon` de 2 niveles → "coordinates not
sufficiently nested"); la columna quedó en jsonb y los inserts de TypeORM
(`ST_GeomFromGeoJSON($n)::geometry`) daban `column "geometry" is of type
jsonb but expression is of type geometry` (500). Remediación:

1. Fila reparada a mano (el anillo se envolvió a 3 niveles, conservando el dato).
2. Migración de prod por fases con `render psql` (CLI): jsonb→text →
   validación por fila (`DO` con `EXCEPTION`: inválidas → `Point(0,0)` +
   NOTICE) → text→`geometry(Geometry,4326)` → índice GIST. Verificado:
   tipo, GIST, 17 parcelas, 0 conversiones perdidas.
3. El DDL idempotente quedó con esa misma secuencia tolerante
   (`f1fc2e5`), condicional por `format_type` en cada paso.

Verificación post-deploy prod: 26/26 statements sin warn · E2E G5 prod
13/13 · smoke de import (upload 201 → confirm `imported` → 2 parcelas con
área geodésica 0.9285 ha → delete cascade) · smoke local 26/26 + create
0.9979 ha. Nota: el upload multipart funciona como `-F "file=@x.geojson"`
(sin `;type=` — con `;type=application/geo+json` el endpoint no responde);
y el ms-gis de prod sigue con cold start de ~63 s hasta que el keep-alive
(UptimeRobot) esté activo.
