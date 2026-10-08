# Plataforma Agrícola Multi-Agente

Sistema completo de gestión agrícola con módulo de agua y riego.

## 📚 Documentación para usuarios (Wiki)

Si buscas **cómo usar AgriPlatform** o quieres conocer el proyecto a fondo, entra a la wiki:

**👉 [docs/wiki/README.md](docs/wiki/README.md)**

Incluye: qué es la plataforma y sus beneficios, inicio rápido, manuales de cada módulo (parcelas, clima y riego, salud de cultivos, suelos, alertas, análisis), planes y precios, privacidad, glosario técnico y preguntas frecuentes — con lenguaje sencillo y ejemplos.

**🎬 Guion del video promocional** (identidad visual + storyboard 90s/30s): [docs/marketing/guion-video-promocional.md](docs/marketing/guion-video-promocional.md)

> La documentación de usuarios vive en `dev`; la producción (`main`) solo lleva la app desplegada.

## Flujo de ramas

| Rama | Uso |
|---|---|
| `dev` | **Desarrollo**: todas las funcionalidades nuevas, pruebas y **toda la documentación** (este README y `doscs/`) |
| `main` | **Producción**: solo recibe código probado desde `dev`. No lleva documentación. Render solo despliega `main`. |

Flujo de trabajo:
1. Todo cambio se hace en `dev` → se prueba localmente (unit, E2E, responsive)
2. Cuando está probado: `git checkout main && git merge dev && git push`
3. Render redespliega `main` automáticamente (~3-5 min)

⚠️ Si al hacer merge `dev → main` Git marca conflictos por archivos `.md` (uno modificó y el otro los borró), resolver **manteniendo el borrado** en `main`: `git rm <archivo>`.

## Requisitos Previos - Windows 10

### 1. Node.js (v18 o superior)
```
Descargar: https://nodejs.org/
Verificar: node --version
```

### 2. Python (3.9 o superior)
```
Descargar: https://python.org/
Verificar: python --version
IMPORTANTE: Marcar "Add Python to PATH" durante instalación
```

### 3. npm (viene con Node.js)
```
Verificar: npm --version
```

## Instalación

### Paso 1: Clonar o copiar el proyecto
```bash
cd C:\Users\Administrador\Desktop\desarrollo
# Si es repositorio git:
git clone <url-del-repositorio> Proyecto
# O copiar la carpeta del proyecto
```

### Paso 2: Instalar dependencias del API Gateway
```bash
cd Proyecto\services\api-gateway
npm install
```

### Paso 3: Instalar dependencias del Frontend
```bash
cd ..\..\apps\web
npm install
```

### Paso 4: Instalar dependencias de servicios Python
```bash
# Servicio de Evapotranspiración
cd ..\..\services\ms-evapotranspiration
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt

# Servicio de Hidrología
cd ..\ms-hydrology
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```

### Paso 5: Base de datos PostgreSQL (persistencia)

API Gateway y ms-advisory persisten en PostgreSQL vía `DATABASE_URL`
(usuarios con hash bcrypt, parcelas, alertas).

**Opción A — PostgreSQL local (sin Docker):**
```sql
-- Conéctate a tu servidor local (psql o pgAdmin) y crea:
CREATE USER agri_user WITH PASSWORD 'agri_password';
CREATE DATABASE agricultural_platform OWNER agri_user;
```

**Opción B — Con Docker:** `docker-compose up -d` (levanta `agri-postgres`
con esas mismas credenciales en el puerto 5432).

Luego crea el archivo `.env` en `services/api-gateway/` y en
`services/ms-advisory/` (hay `.env.example` como plantilla):
```
DATABASE_URL=postgres://agri_user:agri_password@localhost:5432/agricultural_platform
```
En la nube, Render inyecta `DATABASE_URL` automáticamente desde su Postgres
gratis (definido en `render.yaml`).

> **TypeORM `synchronize`:** activo por defecto **solo fuera de producción**.
> En producción (`NODE_ENV=production`) queda desactivado salvo que se defina
> `DB_SYNCHRONIZE=true` explícitamente (úsalo únicamente en el primer arranque
> contra una base de datos vacía y quítalo después).

## Iniciar el Sistema

### Opción 1 — Docker (recomendado)

Levanta la infraestructura **y todos los servicios backend**:
```bash
docker compose up -d     # alias: npm run docker:up
```

Frontend en otra terminal (necesita `npm install` en la raíz una vez):
```bash
npm run dev -w agri-platform-web     # http://localhost:5173
```

### Opción 2 — Manual (Linux / macOS / Windows)

1. PostgreSQL+PostGIS accesible con `DATABASE_URL` (Docker o un servidor propio).
2. `npm install` en la raíz del repo.
3. Servicios NestJS (una terminal cada uno):
```bash
npm run start:dev -w @agricultural-platform/api-gateway   # 3000
npm run start:dev -w ms-advisory                          # 3012
npm run start:dev -w ms-knowledge                         # 3014
```
4. Servicios Python (venv + uvicorn por servicio):
```bash
cd services/ms-climate
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
```
   (Windows: `.venv\Scripts\python -m uvicorn …`). Un servicio por terminal.

| Servicio | Puerto | Servicio | Puerto |
|---|---|---|---|
| ms-climate | 8001 | ms-crop-health | 8014 |
| ms-evapotranspiration | 8011 | ms-planning | 8015 |
| ms-hydrology | 8004 | ms-forecast | 8013 |
| ms-soil | 8003 | ms-erosion | 8012 |
| ms-stats | 8005 | | |

5. Frontend: `npm run dev -w agri-platform-web`

### Opción 3 — Launchers de Windows

Doble clic en `scripts\windows\iniciar.bat` (módulo de agua) o
`scripts\windows\arrancar_todo.bat` (todo junto), o los individuales
(`start_gateway.bat`, `start_climate.bat`, …). Son rutas relativas al repo:
funcionan desde cualquier ubicación.

**Ventana 1 - API Gateway (Puerto 3000):**
```bash
cd C:\Users\Administrador\Desktop\desarrollo\Proyecto\services\api-gateway
npm run start:dev
```

**Ventana 2 - Climate Service (Puerto 8001):**
```bash
cd C:\Users\Administrador\Desktop\desarrollo\Proyecto\services\ms-climate
python -m uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
```

**Ventana 3 - ET Service (Puerto 8011):**
```bash
cd C:\Users\Administrador\Desktop\desarrollo\Proyecto\services\ms-evapotranspiration
venv\Scripts\activate
python -m uvicorn app.main:app --host 0.0.0.0 --port 8011 --reload
```

**Ventana 4 - Hydrology Service (Puerto 8004):**
```bash
cd C:\Users\Administrador\Desktop\desarrollo\Proyecto\services\ms-hydrology
venv\Scripts\activate
python -m uvicorn app.main:app --host 0.0.0.0 --port 8004 --reload
```

**Ventana 5 - Soil Service (Puerto 8003):**
```bash
cd C:\Users\Administrador\Desktop\desarrollo\Proyecto\services\ms-soil
.venv\Scripts\python -m uvicorn app.main:app --host 0.0.0.0 --port 8003
```

**Ventana 6 - Knowledge Service (Puerto 3014):**
```bash
cd C:\Users\Administrador\Desktop\desarrollo\Proyecto\services\ms-knowledge
npm run start:dev
```

**Ventana 7 - Crop Health Service (Puerto 8014):**
```bash
cd C:\Users\Administrador\Desktop\desarrollo\Proyecto\services\ms-crop-health
.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8014
```

**Ventana 8 - Planning Service (Puerto 8015):**
```bash
cd C:\Users\Administrador\Desktop\desarrollo\Proyecto\services\ms-planning
.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8015
```

**Ventana 9 - Forecast Service (Puerto 8013):**
```bash
cd C:\Users\Administrador\Desktop\desarrollo\Proyecto\services\ms-forecast
.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8013
```

**Ventana 10 - Erosion Service (Puerto 8012):**
```bash
cd C:\Users\Administrador\Desktop\desarrollo\Proyecto\services\ms-erosion
.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8012
```

**Ventana 11 - Stats Service (Puerto 8005):**
```bash
cd C:\Users\Administrador\Desktop\desarrollo\Proyecto\services\ms-stats
.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8005
```

**Ventana 12 - Frontend (Puerto 5173):**
```bash
cd C:\Users\Administrador\Desktop\desarrollo\Proyecto\apps\web
npm run dev
```

## URLs del Sistema

| Servicio | URL | Descripción |
|----------|-----|-------------|
| Frontend | http://localhost:5173 | Aplicación web principal (responsive: móvil y desktop) |
| API Gateway | http://localhost:3000 | API principal (auth, parcels) |
| Advisory | http://localhost:3012 | Motor de recomendaciones |
| Knowledge | http://localhost:3014 | Base de conocimiento (artículos) |
| Climate API | http://localhost:8001 | Datos climáticos |
| ET API | http://localhost:8011 | Evapotranspiración FAO-56 |
| Hydrology API | http://localhost:8004 | Datos de ríos USGS |
| Soil API | http://localhost:8003 | Suelo: textura, humedad, balance |
| Crop Health API | http://localhost:8014 | NDVI/NDWI real de Sentinel-2 |
| Planning API | http://localhost:8015 | Aptitud multi-criterio AHP (SCIP-005) |
| Forecast API | http://localhost:8013 | SPI, GDD y escenarios CMIP6 (SCIP-003) |
| Erosion API | http://localhost:8012 | Pérdida de suelo RUSLE (SCIP-002) |
| Stats API | http://localhost:8005 | Estadísticas agrícolas World Bank (DINT-005) |
| API Docs (ET) | http://localhost:8011/docs | Swagger UI |
| API Docs (Hydrology) | http://localhost:8004/docs | Swagger UI |

## Usuario de Prueba (solo desarrollo local)

| Campo | Valor |
|-------|-------|
| Email | daniel@agriplatform.com |
| Contraseña | Daniel.123 |
| Rol | Agricultor |

También hay botones de acceso rápido de demo en la pantalla de login (Agricultor, Gobierno, Admin).

> ⚠️ **Las cuentas demo solo existen en desarrollo.** Desde el endurecimiento
> de seguridad (ver abajo), en producción no se siembran y las que hubiera
> quedado **desactivadas automáticamente** al arrancar el gateway.

## Seguridad (endurecimiento 2026-10-06)

- **Cuentas demo:** solo se siembran si `NODE_ENV != 'production'` (y se
  pueden apagar en local con `SEED_DEMO_USERS=false`). En producción el
  gateway **desactiva** (`is_active=false`) cualquier cuenta demo existente
  al arrancar, porque sus contraseñas son públicas en el repositorio.
- **`JWT_SECRET` obligatorio en producción:** sin la variable el gateway no
  arranca. En desarrollo hay un valor por defecto inseguro con aviso en
  consola. En Render lo genera `generateValue` (render.yaml).
- **Roles:** el registro público siempre crea usuarios `farmer`; el campo
  `role` ya no se acepta en `POST /auth/register` (peticiones que lo incluyan
  reciben 400). Los roles elevados se asignan solo por base de datos.
- **Cuentas desactivadas no pueden entrar**, ni por contraseña ni por Google
  (el login devuelve el mismo error genérico de credenciales inválidas).
- **Rate limiting** (`@nestjs/throttler`): 300 req/min por IP global;
  `/auth/login` y `/auth/register` limitados a 10/min por IP, `/auth/google`
  a 20/min (respuesta 429 al exceder).
- **Cabeceras de seguridad** con `helmet` (CSP desactivada solo porque
  Swagger UI carga scripts inline).
- **Política de contraseña:** 8-80 caracteres con al menos una letra y un
  número, en registro, cambio de contraseña y alta por Google. Validada en
  backend (DTO + `ValidationPipe`) y reflejada en frontend (`RegisterPage`,
  `SettingsPage`, `GoogleSetupPanel`); el backend es la autoridad (400 si no
  cumple).
- **Cuenta QA para pruebas de producción:** los checks no usan ya las cuentas
  demo. `node tests/e2e/provision-qa.mjs` crea una cuenta QA dedicada, copia
  sus parcelas y guarda credenciales en `tests/e2e/.env.qa` (gitignored).
  Batería de verificación: `node tests/e2e/run-checks.mjs` (ver registro de
  cambios de esta fase).

### Deudas técnicas / infraestructura no integrada

- **`POST/PUT /parcels` no valida la geometría:** un `Polygon` con anillo
  de menos de 4 posiciones (visto en "Lote Prod") hace crashear
  `/parcels/:id` (`coordinates[0][2][0]` → ErrorBoundary). Falta validador
  en el DTO + guarda defensiva en `ParcelDetailPage`/`MapView`.

- **Kafka, Keycloak y Redis** existen en `docker-compose.yml` pero la app no
  depende de ellos: en Render `KAFKA_BROKERS=disabled` y `REDIS_HOST=disabled`
  (solo lo usa el orquestador, que queda inerte). Si algún día se necesita
  caché compartida entre instancias, añadir recurso Redis en Render.
- **Sin framework de migraciones:** el esquema lo define TypeORM
  (`synchronize=true` en desarrollo, **`false` en producción**), por lo que
  los cambios de esquema en prod hay que aplicarlos a mano sobre la BD.
  `infra/init-scripts/02-schema.sql` es solo la referencia inicial de Docker.
- **Sesión en `localStorage`** (`token`) — riesgo XSS; sustitución por cookie
  httpOnly + refresh token pendiente (plan de privacidad).
- **Sin páginas legales ni consentimiento** (términos/privacidad/cookies y
  checkbox de registro) — pendiente (plan de privacidad).
- **Reportes PDF/Excel generados en el hilo principal del navegador** — UI se
  congela con informes grandes; Web Worker + límites pendientes.

## Login con Google (opcional)

El sistema soporta **"Continuar con Google"** (Google Identity Services). Si no se configura, el botón simplemente no se muestra y el login con correo/contraseña sigue funcionando.

1. En [Google Cloud Console](https://console.cloud.google.com/apis/credentials) crea credenciales → **ID de cliente OAuth** → tipo **Aplicación Web**
2. En **Orígenes de JavaScript autorizados** añade exactamente: `http://localhost:5173`
3. Copia el Client ID (termina en `.apps.googleusercontent.com`) en **dos** lugares:
   - `services/api-gateway/.env` → `GOOGLE_CLIENT_ID=...`
   - `apps/web/.env` → `VITE_GOOGLE_CLIENT_ID=...` (crea el archivo desde `apps/web/.env.example`)
4. Reinicia gateway y frontend

> ☁️ **En producción (Render)** estos dos valores **no están en `render.yaml`**:
> crear las variables de entorno `GOOGLE_CLIENT_ID` y `VITE_GOOGLE_CLIENT_ID`
> en el dashboard de Render (servicios `agriplatform-api` y `agriplatform-web`)
> y redeploy. Si faltan, el botón "Continuar con Google" no se muestra.

Flujo: el frontend recibe el ID token de Google → `POST /api/v1/auth/google` → el backend verifica el token con Google → crea/vincula el usuario → devuelve el JWT propio.

## Módulo de Agua y Riego

### Producto 1.1: Cálculo de Necesidades de Riego
- **Calculadora FAO-56:** Calcula ET0 con parámetros climáticos
- **10 cultivos soportados:** Maíz, Arroz, Papa, Tomate, Frijol, Café, Cacao, Yuca, Plátano, Sorgo
- **Coeficientes Kc:** Por etapa de crecimiento (inicial, media, final)
- **Volumen:** Conversión mm → litros/m² → litros/ha → m³/ha

### Producto 1.2: Alertas de Riego
- Humedad del suelo bajo umbral
- Estrés por calor (>35°C)
- Riesgo de helada (<2°C)
- Viento alto (>10 m/s)
- Escasez de agua
- Lluvia esperada (posponer riego)

### Producto 1.3: Estimación de Volumen Total
- Eficiencia por método:
  - Goteo: 90%
  - Aspersión: 75%
  - Superficie: 60%
  - Inundación: 50%
  - Pivote Central: 80%

### Producto 1.4: Caudal Multitemporal
- Datos históricos USGS Water Services
- Estadísticas: promedio, mínimo, máximo, percentiles
- Clasificación para riego (Abundant/Normal/Low/Critical)
- Proyecciones futuras (baseline/optimista/pesimista)

## Estructura del Proyecto

```
Proyecto/
├── apps/
│   └── web/                    # Frontend React (responsive móvil/desktop)
│       └── src/
│           ├── pages/          # Páginas de la aplicación
│           ├── components/     # Componentes reutilizables
│           ├── services/       # Clientes API
│           └── stores/         # Estado (Zustand)
├── services/
│   ├── api-gateway/            # API Gateway (NestJS) - auth email/contraseña + Google
│   ├── ms-climate/             # Servicio Climático (Python)
│   ├── ms-evapotranspiration/  # ET FAO-56 (Python)
│   ├── ms-hydrology/           # Hidrología USGS (Python)
│   ├── ms-soil/                # Suelo: pedotransfer USDA + SoilGrids + Open-Meteo (Python, 8003)
│   ├── ms-knowledge/           # Base de conocimiento: artículos y guías (NestJS, 3014)
│   ├── ms-crop-health/         # NDVI/NDWI real Sentinel-2 vía Earth Search (Python, 8014)
│   ├── ms-planning/            # Aptitud multi-criterio AHP con datos reales (Python, 8015)
│   ├── ms-forecast/            # SPI, GDD y escenarios CMIP6 (Python, 8013)
│   ├── ms-erosion/             # Pérdida de suelo RUSLE (Python, 8012)
│   ├── ms-stats/               # Estadísticas agrícolas World Bank (Python, 8005)
│   └── ms-advisory/            # Servicio de Asesoría (NestJS)
├── infra/
│   └── init-scripts/           # Scripts de base de datos
├── tests/
│   └── e2e/                    # Suites E2E de navegador (6 archivos)
├── scripts/windows/            # Launchers Windows (.bat con rutas relativas)
│   ├── arrancar_todo.bat       # Lanza todo junto
│   └── start_*.bat             # Launchers por servicio
└── docker-compose.yml          # Infraestructura: PostgreSQL, Redis, Kafka
```

## Despliegue en la Nube (Render) — gratis, con auto-deploy

El repo incluye **`render.yaml`** (Blueprint) que crea los 6 servicios de una vez.
Cada `git push` a `main` redespliega automáticamente los servicios modificados.

### Pasos (solo la primera vez, ~15 min)

1. Entrar a <https://dashboard.render.com> y registrarse gratis con tu cuenta de GitHub.
2. **New → Blueprint** → conectar tu cuenta de GitHub → seleccionar el repo `daniel-sotomayor/AgriPlatform`.
3. Render detecta `render.yaml` automáticamente → **Apply**.
4. Esperar a que los 6 servicios pasen a *Live* (~10-15 min el primer build).

### Resultado

| Servicio | URL |
|---|---|
| Frontend | `https://agriplatform-web.onrender.com` |
| API Gateway | `https://agriplatform-api.onrender.com` |

- Login de prueba: `daniel@agriplatform.com` / `Daniel.123`
- Kafka y Redis se desactivan automáticamente en la nube (`KAFKA_BROKERS=disabled`, `REDIS_HOST=disabled`); la app funciona sin ellos.
- **Importante**: si Render asigna un nombre con sufijo (ej. `agriplatform-web-xxxx`), actualizar `CORS_ORIGINS` del servicio `agriplatform-api` y `VITE_API_URL` del servicio `agriplatform-web` en el dashboard de Render y hacer redeploy.
- Los servicios *free* duermen tras ~15 min sin tráfico: la primera petición tarda ~30 s en despertar.
- Para activar Google login en la nube: añadir `https://agriplatform-web.onrender.com` a *Authorized JavaScript origins* en Google Cloud Console (APIs & Services → Credentials) **y crear las variables `GOOGLE_CLIENT_ID` (agriplatform-api) y `VITE_GOOGLE_CLIENT_ID` (agriplatform-web) en el dashboard de Render** — `render.yaml` ya no las incluye.
- **Postgres gratis en Render** (`agriplatform-db`, definido en `render.yaml`):
  **expira a los 30 días**. Al expirar, crear una BD gratis en
  [Neon](https://neon.tech) o un Postgres nuevo en Render y actualizar la
  variable `DATABASE_URL` de `agriplatform-api` y `agriplatform-advisory` en el
  dashboard → redeploy (los datos viven en la BD, la app se reconecta sola).

## Registro de cambios

### 2026-10-08 — Guion del video promocional (`dev`)

- **`docs/marketing/guion-video-promocional.md`**: documento para producir
  el video promocional — resumen del proyecto, identidad visual oficial
  (paleta Tailwind `primary #22c55e` / `water #3b82f6`, Inter, logo
  Sprout, mensajes clave con cifras reales), guion escena por escena de
  **90 s** (problema → presentación → parcelas satelite → riego FAO-56 →
  NDVI → alertas → cierre) y **versión corta 30 s** vertical para redes,
  consejos de producción y copy para publicar. **Parte 8**: prompts
  listos para pegar en Veo 3 / Sora / Runway / Kling (maestro bilingüe +
  8 escenas), con tips de generación. Enlazado desde el README y la wiki.

### 2026-10-08 — Ajustes de landing (mapa, satélites, privacidad, plantas) + wiki de usuario (`dev`)

- **Landing post-Fase C** (`57ff55f`, `4e5ccca`, `f6eaf45` → prod): mapa
  satelital **sin parcelas demo** (solo vista Esri de la zona agrícola);
  ancla "Beneficios" del navbar corregida a `#problema`; **3 satélites
  orbitando el globo canvas** (órbitas inclinadas, anillo tenue,
  ocultación tras la Tierra); **modal de política de privacidad**
  (`PrivacyModal` + `privacyStore`) abierto desde el aviso de cookies y
  el footer; **animaciones de plantas** en Beneficios (`PlantScene`:
  mata seca marchitándose y planta sana creciendo con cielo, nubes,
  montículos de tierra, flor y abejita; respeta
  `prefers-reduced-motion`). Prod verificado 21/21 + 10/10 legal
  (bundle `index-fA30TbuR.js`).
- **Wiki de usuario** (`1160c78`, solo `dev` según la convención): 13
  documentos en `docs/wiki/` — índice, qué es AgriPlatform e inicio
  rápido, manuales de parcelas/clima-riego/salud-análisis/suelos-plan/
  alertas/noticias-ayuda, planes y precios, privacidad, glosario y FAQ,
  con ejemplos y lenguaje humano, verificados contra el código real.
  Enlazada desde el README principal.
- **Verificación**: `tsc` ✓, `check-landing` 28/28, `check-legal` 12/12,
  `check-prod-landing` 21/21 y `check-prod-legal` 10/10.

### 2026-10-08 — Fase C: landing de marketing pública con testimonios (`dev` → `main`)

- **Rutas**: la landing vive en `/` (pública, SEO/OG ya apuntaban ahí); el
  dashboard pasa a **`/dashboard`** y el resto de rutas de la app se
  conservan (`/parcels`, `/weather`, …) envueltas en una *layout route* con
  `ProtectedRoute`. Se migraron `navigate('/login→/dashboard')` tras login
  (Login/Register), el link del Sidebar de Dashboard, el CTA "Ir al panel"
  de Checkout, y los tests e2e (`waitForURL('**/dashboard')` en 01–06,
  check-export, check-prod-report, check-prod-google, check-prod-register-plan).
- **Landing (`LandingPage` + `components/landing/`)**: navbar sticky con
  anclas y CTA "Iniciar sesión"; hero "Decide con datos, no con intuición"
  con **globo terráqueo 3D en canvas 2D** (`EarthGlobe`: dot-globe de
  continentes, meridianos, estaciones de datos con arcos pulsantes,
  parallax con el cursor, respeta `prefers-reduced-motion`); métricas
  reales animadas (11 microservicios, 7+ fuentes, 16 días de pronóstico,
  10 m Sentinel-2); problema/solución; 9 módulos reales con *tilt 3D*
  (`TiltCard` + `framer-motion` en `Reveal`); cómo funciona; fuentes de
  datos verificables con links; **mapa satelital interactivo**
  (Leaflet + Esri World Imagery, mismas capas que `MapView`, con 3
  parcelas demo y tooltips); precios reales de `lib/plans.ts`
  (Gratuito $0 / Pro $9 / Empresarial $29); FAQ acordeón; CTA final;
  footer con privacidad. Tema claro/oscuro respetado vía clases `dark:`.
- **Testimonios (backend `TestimonialsModule`)**: tabla `testimonials`
  creada de forma idempotente en `EnsureIndexesService`
  (`CREATE TABLE IF NOT EXISTS` + índices; 6/6 al arrancar — prod corre
  con `synchronize=false`) y añadida a `infra/init-scripts/02-schema.sql`.
  `GET /public/testimonials` público (sin `user_id`/email; `author_name`
  oculto si es anónimo; `mine` se marca solo con JWT válido),
  `POST /testimonials` (JwtAuthGuard + `@Throttle` 3/min + máximo
  **3 por usuario**, rating 1–10, contenido 10–600 chars) y
  `DELETE /testimonials/:id` (solo el dueño). `JwtModule` exportado desde
  `AuthModule`. Frontend: sección en la landing con formulario
  (rating 1–10, casilla anónimo, nombre opcional), lista pública y borrado
  de los propios.
- **E2E nuevos**: `check-landing.mjs` (local, 22 aserciones: hero, globo,
  métricas, módulos, fuentes, mapa con tiles+polígonos, testimonios,
  precios, FAQ, CTA→register, footer, overflow, tema oscuro) y
  `check-prod-landing.mjs` (prod, 16). Fixes e2e derivados: suites 01–06
  aceptan el banner de cookies (B4), `01` idempotente al limpiar parcelas
  "Parcela E2E" residuales, espera explícita de la card tras volver a
  `/parcels`, y `check-planning` espera 75 s (ms-planning tarda ~17 s en
  frío con SoilGrids/Climate reales).
- **Verificación**: `tsc` + `vite build` limpios (bundle
  `index-RyF0Pmyf.js` local) · jest gateway **96/96** (8 nuevos de
  testimonials + spec de EnsureIndexes actualizado a 6 statements) ·
  batería local **195/195** (10 checks: env 9, erosion 8, export 12,
  forecast 8, landing 22, legal 12, seo 11, soilcap 9, stats 7,
  weather-loc 4 + suites 01–06: 93) · flujo testimonios probado por curl
  en local y en prod (create/list/mine/delete/límite) · **producción
  193/193** en 14 scripts check-prod (bundle `index-DGe1ORyz.js`,
  `GET /public/testimonials` → `[]` con la tabla creada por el DDL al
  arrancar, check-prod-landing 16/16, retry de register-plan 20/20 tras
  ajustar la aserción a `/dashboard`). Commits `bbbb18f`, `f57fb9a`,
  merge `e3e7c64`.

### 2026-10-08 — Fase B4: privacidad base y portabilidad de datos (`dev` → `main`)

- **`GET /auth/export`** (JwtAuthGuard): devuelve JSON
  `agriplatform-datos-personales-v1` con el perfil del usuario
  **sin `password_hash`**, sus parcelas, sus tarjetas (solo marca/
  últimos 4 dígitos/vencimiento) y sus pagos; nunca incluye datos de
  otros usuarios. `AuthModule` pasa a inyectar `PaymentIntent`.
- **Botón «Descargar mis datos (JSON)»** en Mi Perfil → descarga vía
  `downloadBlob` con el JSON del endpoint.
- **Página pública `/privacy`**: política de privacidad base (datos
  recogidos, con quién se comparten, finalidad, conservación, derechos
  de acceso/rectificación/supresión/portabilidad, cómo exportar o
  borrar los datos, menores de edad) con **nota explícita de que el
  texto está pendiente de revisión legal** (la LOFATDP no se pudo
  verificar — el buscador web devolvió403). Enlace desde el login y
  desde el banner.
- **`CookieBanner`** (`components/legal/`): aviso informativo sobre
  `localStorage` (sesión/tema/preferencias), el script de Google al
  usar «Continuar con Google» y la ausencia de cookies de publicidad;
  consentimiento persistido en `localStorage` (`cookie-consent`) y
  montado en `App` (visible también en `/login` y `/privacy`).
- **Verificación**: jest gateway **88/88** (+4 tests de
  `exportUserData`: sin hash, sin PAN, filtrado por usuario, 404);
  `tsc --noEmit` ✓ `vite build` ✓; e2e local **87/87** incluido el
  nuevo `check-legal.mjs` **12/12** (política accesible sin sesión,
  banner visible y persistente tras «Entendido», descarga del JSON con
  formato v1, sin `password_hash` ni contraseña en claro);
  `check-planning` flakeó por cold start y pasó6/6 en el reintento.
- **Producción** (merge `559bfff`): bundle `index-DxtPiKr_.js` ✓,
  `GET /auth/export` devuelve401 sin token ✓, `check-prod-legal.mjs`
  **10/10** (política pública, banner, export QA con5 parcelas y sin
  `password_hash`); batería prod **158/158** (13/13 scripts —
  `dark`/`report`/`settings`/`check-prod` requirieron reintento por
  cold start y red, mismo patrón que en B2/B3; locales **87/87**).

### 2026-10-08 — Fase B3: reportes en Web Worker + límites de exportación (`dev` → `main`)

- **Generación fuera del hilo principal**: `downloadPDFReport` y
  `downloadXLSX` ahora construyen el archivo en un **module worker**
  (`src/lib/report.worker.ts`, chunk `report.worker-*.js` cargado solo
  al exportar) — antes jsPDF/XLSX corrían en el hilo principal y
  congelaban la pestaña con informes grandes. Si el worker falla o
  supera su timeout (30 s), se usa **fallback síncrono** en el hilo
  principal: la descarga nunca se pierde.
- **Builders puros**: `buildPDFBlob`/`buildXLSXBlob` (sin DOM) extraídos
  de las funciones de descarga; el worker y el fallback comparten la
  misma lógica. `download*` devuelven `Promise<void>`; los call sites
  con toast await/catch (Analytics, ParcelDetail) y los botones sin
  toast encadenan `.catch(console.error)`.
- **Límites** (`EXPORT_LIMITS`):20 hojas /10 000 filas por hoja en Excel
  (con fila marcadora "…N filas omitidas" y hoja "Nota"), y60 secciones
  /500 filas /60 puntos de gráfica en PDF (con sección "Secciones
  omitidas") — acota CPU/memoria ante datos inesperadamente grandes.
- **Vite**: `worker.format: 'es'` en `vite.config.ts` (el formato iife
  por defecto no soporta code-splitting con jsPDF/xlsx).
- **Verificación**: `tsc --noEmit` ✓, `vite build` ✓ (chunk
  `report.worker-*.js` generado); e2e local **74/74** (export 12/12);
  creación del worker confirmada en vivo con Playwright
  (`page.on('worker')` → `report.worker.ts?worker_file&type=module`) y
  descarga efectuada por el worker, no por el fallback.
- **Producción** (merge `ce42863`): bundle `index-Dqvkwg-j.js` con
  código B3 ✓, chunk `report.worker-Cgo53zkR.js` descargable (684 KB)
  ✓; verificación funcional del worker en prod **6/6** (login QA,
  parcelas, export Excel y PDF de ficha — ambos generados por
  `report.worker-*.js`, no por el fallback); batería prod **148/148**
  (12/12 scripts; `dark` requirió4 intentos y `payment2` por la
  intermitencia de red del sandbox→Render, misma nota que en B2).

### 2026-10-06 — Fase B2: caché multinivel sin Redis (`dev` → `main`)

- **Nivel cliente**: `@tanstack/react-query` (^5.104) con
  `QueryClientProvider` en `main.tsx` (staleTime 30 s, gcTime 5 min,
  retry 1, sin refetch por foco); `DashboardPage` migrado a
  `useQuery` (deduplica llamadas concurrentes y evita re-fetch en cada
  mount; la query se habilita al terminar de cargar parcelas y se
  re-ejecuta si cambia el conjunto).
- **Nivel HTTP**:
  - Gateway Nest: middleware `cacheControlMiddleware` →
    `Cache-Control: private, max-age=5, must-revalidate` en GET
    exitosos **excepto** `/auth`, `/payments` y `/payment-methods`
    (sesión/planes siempre frescos) y excepto errores.
  - Los 9 servicios Python: middleware FastAPI →
    `Cache-Control: public, max-age=30` en GET 200.
- **Nivel servicio (donde Redis está inerte en prod)**: `CacheService`
  de ms-climate, ms-evapotranspiration y ms-hydrology reescrito con
  (1) **memoria in-process con TTL** (siempre activa; con capa defensiva
  de10 000 claves) — antes, con `REDIS_HOST=disabled`, la caché era un
  no-op y cada visita re-hacía llamadas a Open-Meteo/NASA/USGS; y (2)
  **`get_or_set(key, factory, ttl)` con single-flight por clave**:
  peticiones concurrentes de la misma clave comparten una sola
  ejecución (anti-stampede); si la factory falla, todos reciben el
  error y la clave queda libre para reintentar. Routers migrados:
  climate (5 endpoints), irrigation (2) y river_flow (3).
- **Verificación**: pytest **231/231** (+27 tests de cache, +6 de
  headers, con `conftest.py` que limpia la caché de módulo entre tests);
  jest gateway **84/84** (+4 middleware); `tsc` ✓ `vite build` ✓;
  en vivo local: `public, max-age=30` en los 9 servicios,
  `private, max-age=5` en el gateway y0 en `/auth`,
  segunda petición de `/weather/current` → `cached:true`;
  batería local e2e **75/75** (planning flakeó en la primera pasada
  tras reinicio de servicios y pasó6/6 en el reintento).
- **Producción** (merge `1c0a405`): bundle nuevo `index-D_Y_flIN.js`,
  header `private, max-age=5` en el gateway de Render y
  `public, max-age=30` en ms-erosion de Render; batería prod **148/148**
  aserciones (12/12 scripts). Nota: los scripts verdes se acumularon
  en corridas sucesivas porque el tier gratuito de Render y la red del
  sandbox presentaron intermitencias durante la sesión
  (`ERR_ADDRESS_UNREACHABLE`, servicios en frío y429 de rate-limit al
  repetir corridas); **ningún fallo fue de lógica de la app**.

### 2026-10-06 — Fase B1: queries e índices para escala (`dev` → `main`)

- **Paginación opcional en `GET /parcels`**: sin parámetros devuelve el
  array completo (contrato histórico intacto, el frontend no cambia);
  con `?page=` y/o `?limit=` pagina con `take/skip` y devuelve
  `{ items, total, page, limit, pages }`. `limit` se recorta a **200**,
  `page`/`limit` no numéricos caen a defaults (el test destapó
  `Math.max(NaN,1)=NaN`, corregido en el service y no solo en el
  controller).
- **`EnsureIndexesService`** (`database/ensure-indexes.service.ts`):
  al arrancar aplica `CREATE INDEX IF NOT EXISTS` sobre
  `parcels(user_id, created_at DESC)`,
  `payment_intents(user_id, created_at DESC)` y
  `payment_methods(user_id)` — en producción (`synchronize=false`) es
  la única vía para garantizarlos; un índice que falla no bloquea el
  arranque (warn + sigue).
- **Índices únicos duplicados eliminados** en `user.entity.ts`
  (email/google_id tenían `@Index({unique:true})` **y**
  `@Column({unique:true})` → dos índices con el mismo criterio; se
  mantiene solo el de columna).
- **Historial de pagos** ya limitado a `take: 20` (se verificó, sin
  cambio).
- **Verificación**: jest **80/80** (+7 parcels, +2 ensure-indexes),
  `tsc` ✓, `nest build` ✓, eslint ✓; smoke local en vivo (envelope,
  clamp 200, array sin parámetros); batería local 69/71 + planning 6/6
  en reintento (flake de servicio frío). **Producción** (`b7205c8`):
  envelope `{"items":2,"total":5,"pages":3}` ✓, array sin parámetros
  ✓, clamp ✓, rate-limit 10×401+429 ✓, batería prod **148/148**
  (la primera corrida tras el deploy flaqueó 4 aserciones de
  `check-prod-account` por cold start; reintento 10/10).

### 2026-10-06 — Endurecimiento de seguridad en producción (`dev` → `main`)

- **Commits en `dev` → merge a `main`** (bundle `index-D2ijUQmo.js`):
  `c5cb643` endurecimiento (helmet, DTOs de contraseña, `@Throttle`,
  registro sin `role`, `JWT_SECRET` obligatorio, demos desactivadas en
  prod, `synchronize=false`), `e6f4cdd` cuenta QA + `provision-qa.mjs`,
  `2894533` limpieza de launchers, `51fe7d2` sección de seguridad en este
  README, `8baec0f` capturas portables con `os.tmpdir()`.
- **Batería de producción completa: 148/148 aserciones verdes** con la
  cuenta QA (`check-prod-account` 10, `dark` 10, `env` 9, `fasef` 25,
  `forecast` 4, `google` 12, `m5` 7, `payment` 19, `register-plan` 20,
  `report` 7, `settings` 18, `check-prod` 7).
- **Rate limiting en vivo (prod):** 10 logins fallidos consecutivos →
  401 y el **11.º → 429** ✓.
- **Smoke manual post-deploy:** 0 botones de demo en el bundle, login
  `daniel@` → 401 (deshabilitadas por diseño), login QA → 201, contraseña
  débil → 400, registro con `role` → 400, cabeceras helmet presentes.
- **Fixes de la batería:** placeholder de contraseña en
  `check-prod-register-plan` (el texto de `RegisterPage` cambió);
  `check-prod-payment` limpia métodos residuales antes de añadir y espera
  con `waitFor(detached)` el borrado (flake por ítems entre corridas).
- **Datos QA corregidos:** "Lote Prod" tenía `crop_id=null` (el guard de
  `CropHealthPage` ocultaba todo el módulo 4) y un anillo de 2 puntos que
  rompía `ParcelDetailPage` con ErrorBoundary (`coordinates[0][2][0]` →
  `undefined`); ambos corregidos vía `PATCH /parcels/:id`.
- **Nota:** las cuentas demo (incluida `daniel@agriplatform.com`)
  quedaron desactivadas en producción; para reactivarlas cambiar la
  contraseña y `UPDATE users SET is_active=true WHERE email IN (…)`.

### 2026-09-28 — Fase F: pagos reales en cripto (USDT/BSC → cuenta Binance) (`dev` → `main`)

- **Decisión de producto (vía A)**: cobro de planes Pro ($9) y Empresarial
  ($29) con **USDT en BNB Smart Chain** que cae directo en la cuenta/wallet
  Binance del propietario. Sin pasarela de terceros, sin KYC de comercio y
  **sin PCI** (nunca se toca una tarjeta). Las tarjetas BDV/Banesco/Binance
  Visa siguen disponibles como método demo guardado (marca + últimos 4).
- **Cómo paga el usuario**: elegir un plan de pago abre
  `/checkout/:id` — QR + dirección de destino copiable, **monto único con 4
  decimales** (ej. `9.4137 USDT`, evita colisiones entre pagos), red
  BEP-20/BSC indicada, cuenta regresiva de **60 min** y polling cada 5 s.
  Estados: *pendiente → confirmado* (plan activo 30 días) o *expirado* con
  botón **Generar nuevo pago**. Al confirmar se actualiza la sesión.
- **Backend** (`services/api-gateway/src/payments/`):
  - Entidad `payment_intents` (`plan`, `amount_usd numeric(12,4)`,
    `to_address`, `status`, `tx_hash`, `expires_at`).
  - `POST /payments/intent` · `GET /payments/intent/:id` ·
    `POST /payments/intent/:id/simulate` · `GET /payments/history`
    (todos con JWT; plan distinto de `pro|business` → 400).
  - **`BscVerifierService`**: verifica el pago leyendo la blockchain por
    **JSON-RPC público de BSC** (`eth_blockNumber` → `eth_getLogs` del
    contrato USDT `0x55d3…7955` filtrando `Transfer` hacia la dirección
    destino con valor ≥ monto, y `eth_getBlockByNumber` para exigir que el
    bloque sea posterior al intent). Sin API keys; cualquier fallo del RPC
    deja el intent pendiente y el polling reintenta.
  - **Activación**: al confirmar → `users.plan` +
    `plan_expires_at = +30 días`; `validateUser` (en cada request
    autenticado) hace **downgrade automático a `free` al vencer**;
    `PATCH /auth/plan` limpia el vencimiento (cambio manual/demo).
  - **Env vars** (`render.yaml`): `PAYMENTS_MODE=demo|live` (default
    `demo` → botón "Simular pago"), `RECEIVE_WALLET_ADDRESS` (tu dirección
    de depósito USDT-BEP20 de Binance; **obligatoria en live** → si falta,
    crear intent devuelve 500), `BSC_RPC_URL` opcional.
- **Frontend**: `pages/CheckoutPage.tsx` (QR con lib `qrcode`, copiar
  dirección, countdown, confirmación con enlace a BscScan, renovación),
  `paymentsAPI` en `services/api.ts`. Registro/Login: Pro/Empresarial →
  checkout (el plan sólo se activa al confirmar el pago); free sigue
  directo. Configuración: "Mejorar plan" → checkout +
  `data-testid="current-plan-expires"` ("Activo hasta …"). Sidebar
  muestra el plan real y navega a Configuración. Se **elimina
  `PaymentStep`** (el paso de tarjeta del registro es reemplazado por el
  checkout). `.btn-*` ahora `inline-flex` (icono y texto en línea).
- **Verificación**: jest **58/58** (+14: `payment-intents.service.spec`
  y `bsc-verifier.service.spec`); `tsc` ✓ `nest build` ✓ `vite build` ✓;
  QA local `qa-fasef.mjs` **16/16** con API mockeada.
- **Producción**: e2e nuevo `tests/e2e/check-prod-fasef.mjs` **25/25**
  (API: crear intent con monto/dirección/red, 400 plan inválido, 401 sin
  token, 404 ajeno, simular → confirmado, plan `pro` persiste con ~30
  días, historial, doble simular → 400, reset a `free`; UI: Settings →
  checkout con QR/countdown/MODO DEMO → simular → confirmado → Plan Pro
  ACTIVO con vencimiento → limpieza). `check-prod-register-plan` actualizado
  al nuevo flujo **20/20** · regresión **check-prod 7/7 · check-prod-settings
  18/18 · check-prod-payment 19/19 · check-prod-account 10/10 ·
  check-prod-dark 10/10**.
- **Para cobrar de verdad**: en Render → servicio `agriplatform-api` →
  Environment → `PAYMENTS_MODE=live` y `RECEIVE_WALLET_ADDRESS=0x…` (tu
  dirección USDT BEP-20 de Binance). Reinicia el servicio y listo: el
  checkout verifica el pago on-chain en lugar del botón demo.

### 2026-09-28 — Modo oscuro completo (claro / oscuro / sistema) (`dev` → `main`)

- **Decisión de producto**: tema en **3 estados** — Claro, Oscuro y
  **Sistema** (default, sigue `prefers-color-scheme`), con toggle rápido en
  el Header (icono ☀/🌙/💻, ciclo claro→oscuro→sistema) y tarjeta
  **"Apariencia"** en Configuración. Persistencia en `localStorage ('theme')`.
- **Sin flash blanco**: script inline en `index.html` aplica la clase `dark`
  en `<html>` **antes de pintar**; `themeStore.applyTheme` sincroniza al
  arrancar y reacciona en vivo a cambios del SO.
- **Infraestructura**: `darkMode: 'class'` en Tailwind; nuevo
  `stores/themeStore.ts` (zustand); `<meta theme-color>` dinámico
  (#10b981 claro / #0f172a oscuro).
- **CSS global** (`styles/index.css`): variantes `dark:` en `.card`,
  `.stat-card`, `.input-field`, `.label`, `.btn-*`, `.sidebar-link*`,
  badges, `body` y scrolls; **Leaflet** (fondo del mapa y popups) y
  **Recharts** (rejilla, ejes, texto y tooltip vía CSS) legibles en oscuro.
- **Migración de las 30 páginas/componentes .tsx** (~**692 variantes `dark:`
  añadidas** en 2 pasadas semi-automáticas): pase 1 grises básicos
  (`bg-white`→`dark:bg-gray-800`, `bg-gray-50`→`dark:bg-gray-900`,
  `text-gray-900/600/500`→`dark:text-gray-100/400`, bordes y `hover:*`);
  pase 2 tonos `-50/-100/-700/-800` de las 9 paletas (primary, water,
  green, blue, yellow, red, orange, purple, cyan) → `dark:bg-*-900/30|40`,
  `dark:text-*-300|200`, `dark:border-*-800`. Gradientes claros de
  Login/Register/Dashboard/Riego con `dark:from/to-gray-900·950`. El botón
  "Continuar con Google" queda blanco a propósito (guía de marca Google).
- **Verificación**: `tsc` ✓ `vite build` ✓ (sin cambios de backend en esta
  feature); QA local `qa-dark-mode.mjs` **8/8** (SO oscuro→dark inmediato,
  SO claro→light, ciclo del toggle, persistencia tras recarga, tarjeta
  Apariencia, 0 pageerror) con capturas de Login/Dashboard/Settings en
  ambos modos.
- **Producción**: e2e `tests/e2e/check-prod-dark.mjs` **10/10** (sin flash en
  prod, toggle visible y persiste con recarga, Apariencia alterna y respeta
  Sistema, hint correcto) · regresión **check-prod 7/7 · check-prod-settings
  18/18 · check-prod-payment 19/19 · check-prod-account 10/10 ·
  check-prod-register-plan 17/17**.

### 2026-09-28 — Configuración más cómoda: teléfono real, sin rol, contraseña plegada (`dev` → `main`)

- **Informe del usuario**: en *Información Personal* no se veía el teléfono
  (el perfil no lo traía y `saveSettings` no persistía nada), sobraba el
  campo *Rol* y el formulario de *Cambiar Contraseña* estaba siempre a la
  vista.
- **Backend**: nuevo `PATCH /auth/profile` (`full_name` opcional ≥2, `phone`
  opcional con patrón E.164 **o vacío para eliminarlo**; normaliza
  espacios/guiones/paréntesis y guarda `null` si se vacía); 400 con teléfono
  inválido, 401 sin token. `buildAuthResponse` (login/registro/Google) y
  `validateUser` (perfil) ahora incluyen **`full_name` y `phone`**, así el
  teléfono del usuario llega al frontend. jest **39/39** (+4 tests de
  `updateProfile`: normalización, vacío→null, parcial, id inexistente).
- **Frontend (`SettingsPage`)**:
  - *Información Personal*: **teléfono precargado desde el perfil** y
    **persiste al guardar** (PATCH al backend + actualiza store/localStorage);
    nombre y teléfono en **2 columnas** en desktop; **campo Rol eliminado**;
    correo **solo lectura** con nota (no hay endpoint de cambio de email).
  - *Cambiar Contraseña*: **plegado** — sólo aparece al pulsar el toggle
    "Mostrar/Ocultar" (chevron), testids `password-toggle`/`password-form`.
  - Guardar es **real** (antes sólo escribía en localStorage).
- **Verificación**: `tsc` ✓ `nest build` ✓ `vite build` ✓; QA local
  `qa-settings.mjs` **9/9** (teléfono precargado, sin Rol, oculto→toggle→
  oculta, email readonly, PATCH con body correcto, toast, 0 pageerror).
- **Producción**: e2e `tests/e2e/check-prod-settings.mjs` **18/18**
  (API: perfil con nombre, PATCH normaliza `+57 (300) 111-2233` →
  `+573001112233`, persistencia tras login, 400 inválido, 401 sin token,
  vacío→null; UI: teléfono visible, sin Rol, contraseña plegada con toggle,
  guardar desde la UI persiste `+573009998877`, limpieza 200) ·
  regresión **check-prod 7/7 · check-prod-payment 19/19 · check-prod-account
  10/10 · check-prod-register-plan 17/17**.

### 2026-09-28 — Selección de plan antes del pago en el registro (`dev`)

- **Concepto**: el registro ahora pide **primero elegir plan** (Gratuito /
  Pro / Empresarial) **y sólo después los datos de pago**. El plan elegido se
  **guarda en el perfil** (`users.plan`, columna nueva con `default: 'free'`,
  la sincroniza `synchronize: true`). Plan **Gratuito → se omite el paso de
  pago** y el usuario entra directo; Pro/Empresarial → paso de pago.
- **Backend (gateway)**: columna `plan` en `user.entity.ts`; nuevo
  `PATCH /auth/plan` (`auth.controller.ts`, DTO con `@IsIn(['free','pro',
  'business'])` → 400 si el plan no existe, 401 sin token) respaldado por
  `AuthService.updatePlan`; `buildAuthResponse` y `validateUser` ahora
  devuelven `plan` (login, registro, Google y perfil).
- **Frontend**: nuevo `lib/plans.ts` (3 planes con precio/features) y
  `components/plans/PlanPicker.tsx` (testids `plan-step`,
  `plan-card-free|pro|business`); etapas de registro `account → plan →
  payment` en `RegisterPage` **y** `LoginPage`/`GoogleSetupPanel`
  (`onSetupDone`): crear cuenta → plan → (si paga) payment → `/`.
  `authAPI.updatePlan` en `services/api.ts`; `User.plan` en tipos.
- **Configuración**: la tarjeta "Plan Actual" deja el texto hardcodeado y
  muestra el **plan real del usuario** (nombre, precio, features, badge
  GRATIS/ACTIVO, testids `current-plan-name|badge|price`) con botón real
  de upgrade (`upgrade-plan-btn`) que llama a `PATCH /auth/plan`.
- **Fix (importante)**: el panel Google se **desmontaba** al completarse el
  setup (`googleSetup` pasa a `null` en el store) perdiendo su etapa interna;
  la etapa ahora vive en la página padre vía `onSetupDone` (afectaba también
  al pago post-Google, bug preexistente).
- **Verificación**: jest gateway **35/35** (+4 tests de `updatePlan`:
  guarda/persiste, acepta free/pro/business, rechaza `gold`/id inexistente,
  usuarios nuevos arrancan en free); `tsc` ✓ `nest build` ✓ `vite build` ✓;
  QA local `qa-register-plan.mjs` **10/10** (registro→plan→pago Pro,
  registro→free→entra directo, Google→plan Empresarial→pago, PATCH con
  bodies correctos, 0 pageerror).
- **Producción**: e2e `tests/e2e/check-prod-register-plan.mjs` **17/17**
  (API: plan inicial free, `PATCH /auth/plan` 200/401/400, login y perfil
  persisten el plan, cuenta2 free; UI: plan-step con 3 planes antes de pagar,
  Pro → paso de pago, Configuración "Plan Pro / ACTIVO", free entra directo,
  limpieza de 4 cuentas 200); regresión **check-prod 7/7 · check-prod-payment
  19/19 · check-prod-google 12/12 · check-prod-account 10/10**. (Nota: el
  primer e2e dio 3 falsos por un bug propio del script — enviaba `full_name`
  al login y el DTO `LoginDto` lo rechaza con 400; corregido.)

### 2026-09-28 — Selector de país con banderas SVG y dropdown con buscador (`dev` → `main`)

- **Frontend**: `PhoneInput` deja el `<select>` nativo (texto largo, aspecto
  pobre) por un **dropdown personalizado**: botón compacto
  `bandera + código + chevron`, panel con **buscador** ("Buscar país o
  código…", filtra por nombre, código de marcación o ISO), 192 países en
  lista ordenada con **bandera, nombre y +código**, check de selección,
  país actual resaltado, y cierre con Escape o clic fuera.
- **Banderas reales con `flag-icons`** (SVGs empaquetados en el propio
  build, sin CDN externo): los emojis 🇨🇴 se renderizan como letras "CO"
  en algunos entornos/sistemas; con SVG la bandera se ve siempre
  (4×3 con borde sutil y esquinas redondeadas).
- **QA local**: hook `window.__qaGoogleSetup()` en `main.tsx` sólo en
  `npm run dev` (no compila en producción) para abrir el panel de
  registro Google sin backend, más scripts de navegador que abortan
  Google Fonts (bloqueado en este entorno) para poder capturar pantallazos.
- **Verificación**: QA local **15/15** con capturas (bandera en botón,
  buscador, 192 opciones, filtro Colombia → `fi-co`, selección → +57,
  validación E.164 en vivo, Escape) ; `tsc --noEmit` ✓; `vite build` ✓
  (142 SVG de bandera emitidos, 0 faltantes; los pequeños van inline).

### 2026-09-28 — Métodos de pago (modo demo): alta en registro + Configuración (`dev` → `main`)

- **api-gateway**: nuevo módulo `payments` con
  `GET/POST /payment-methods` y `DELETE /payment-methods/:id` (JWT;
  cada usuario sólo ve/borra las suyas → 404 si es ajena). **Modo demo
  sin pasarela de pago**: nunca se almacena el PAN ni el CVV, sólo
  `brand, last4, exp_month, exp_year, holder, is_default` (la entidad
  `PaymentMethod` no tiene columna para el número completo). Validación
  completa en `card-rules.ts`: marcas Visa/Mastercard/Amex/Discover/
  Diners con longitudes y CVV por marca, **algoritmo de Luhn**,
  vencimiento no pasado (año máx. +20) y titular ≥3 caracteres; la
  primera tarjeta se marca `is_default`. `deleteAccount` ahora borra
  también los métodos de pago (cascade junto a parcelas).
- **Frontend**: librería `lib/paymentCards.ts` (detección de marca,
  Luhn, formato con grupos por marca — Amex 4/6/5 —, MM/AA y mensajes
  en español con estado *incompleto/válido/inválido*), componente
  `PaymentMethodForm` con validación en tiempo real y badges de marca,
  y `PaymentStep` (paso **opcional** tras registrarse, con "Omitir por
  ahora"). `RegisterPage` pasa por etapa `account → payment` tras crear
  la cuenta; `GoogleSetupPanel` suma etapa `setup → payment` después de
  completar con Google; **Configuración** gana la tarjeta "Métodos de
  pago" (`data-testid="payment-methods-card"`) con listado, alta y
  borrado. `paymentAPI` en `services/api.ts`.
- **Verificación local**: jest **31/31** (8 nuevos: alta válida guarda
  sólo marca/last4; rechaza Luhn, marca desconocida, vencida, CVV y
  titular cortos; listado propio; aislamiento entre usuarios; borrado);
  `tsc --noEmit` ✓; `vite build` ✓; `nest build` ✓.
- **Despliegue y verificación en producción** (main `11c7a27`):
  `check-prod-payment.mjs` **19/19** (fase API con dos cuentas
  desechables: registro 201, 401 sin token, alta Visa 201 respondiendo
  sólo `brand+last4` — sin PAN/CVV en la respuesta —, 400 de Luhn,
  marca desconocida, vencida y titular corto, listado propio=1 y ajeno=0,
  borrado de ambas cuentas 200 con cascade; fase UI en Configuración:
  tarjeta visible, formulario abre, validación en tiempo real
  "✓ VISA válida", alta → aparece en la lista, borrado vía UI → lista
  vacía, sin pageerror) + `check-prod` **7/7** y `check-prod-account`
  **10/10** de regresión.

### 2026-09-28 — Cierre de cuenta: eliminar mi cuenta (`dev` → `main`)

- **api-gateway**: nuevo `DELETE /auth/account` (requiere JWT). Para
  cuentas con contraseña local exige la contraseña actual (400 si falta,
  401 si es incorrecta) y borra primero las parcelas del usuario y luego
  la cuenta (eliminación dura, sin datos residuales); las cuentas
  creadas solo con Google (sin contraseña) se eliminan con el token de
  sesión. `has_password` se agrega a las respuestas de
  login/register/google-complete y a `GET /auth/profile` (vía
  `validateUser`) para que la UI sepa qué confirmación pedir. Tras el
  borrado el JWT queda inválido (la estrategia no encuentra el usuario
  → 401 → la app cierra sesión).
- **Frontend**: **"Zona de Peligro"** en Configuración
  (`data-testid="delete-account-card"`) con advertencia de
  irreversible; pide la contraseña actual (o escribir **ELIMINAR** si la
  cuenta es solo Google, según `has_password` del profile), confirmación
  nativa del navegador y tras éxito hace `logout()` + navegación a
  `/login`. `User.has_password` y `authAPI.deleteAccount()`.
- **Verificación local**: jest **23/23** (4 nuevos: contraseña
  requerida; borrado correcto con parcelas — sólo las del usuario,
  quedan las ajenas — y login posterior 401; cuenta Google sin
  contraseña sin password; id inexistente); pytest **168/168**; `tsc
  --noEmit` ✓; `nest build` ✓; `vite build` ✓.
- **Despliegue y verificación en producción** (main `2a53216`): ciclo
  completo con cuenta desechable vía curl: registro 201 → sin contraseña
  400 "Se requiere la contraseña" → clave incorrecta 401 → clave correcta
  200 `{"success":true,"message":"Cuenta eliminada"}` → login posterior
  401 (cuenta borrada); `check-prod-account.mjs` **10/10** (tarjeta
  visible, Daniel ve campo de contraseña, `has_password=true`,
  401/400/401 de la API, cuenta de Daniel intacta, sin pageerror) +
  `check-prod` **7/7** de regresión.

### 2026-09-28 — Registro Google de primera vez: contraseña + teléfono (`dev` → `main`)

- **api-gateway**: `POST /auth/google` ya **no crea la cuenta en la primera
  vez**. Si el correo de Google no existe devuelve
  `{ needs_setup, setup_token, profile }` (JWT de 15 min con `purpose:
  google-setup`) sin crear el usuario; si la cuenta existe entra directo
  (vínculo Google sin duplicar, igual que antes). Nuevo
  `POST /auth/google/complete` (`setup_token`, `password` ≥6, `phone`):
  crea la cuenta con hash bcrypt + teléfono y devuelve el JWT normal.
  El teléfono se **normaliza a E.164** (quita espacios/guiones/paréntesis)
  y exige `^\+[1-9]\d{6,14}$` con código de país, p. ej.
  `+58 (424) 298-7214` → se guarda `+584242987214` (listo para enviar
  códigos de verificación por SMS/WhatsApp si olvida la clave); rechaza
  token inválido/expirado y no duplica si otra pestaña ya creó la cuenta
  (conserva la contraseña existente y solo completa lo que falte).
  Columna `users.phone` (varchar 30, `synchronize` la agrega en arranque).
- **Frontend**: componente `GoogleSetupPanel` (contraseña + confirmar +
  teléfono con validación en cliente, resumen del perfil Google con
  avatar/correo y "Volver a iniciar sesión") que reemplaza el formulario
  en `/login` y `/register` cuando `authStore.googleSetup` está pendiente;
  `authStore.loginWithGoogle` guarda el estado y `completeGoogleSetup`
  cierra el registro guardando sesión (`localStorage` + navegación `/`).
- **Campo de teléfono con selector de país**: componente `PhoneInput`
  con catálogo de **192 países** (códigos de marcación internacional
  ITU E.164, los mismos que usa WhatsApp; banderas y nombre en español;
  longitud exacta para países conocidos como VE 10, CO 10, MX 10,
  BR 11…), detección automática del país por `navigator.language`
  (fallback VE), campo nacional **sólo dígitos en tiempo real** (las
  letras ni se capturan, se elimina el 0 inicial de marcación local),
  estado ✅/✗ en vivo con longitud por país y vista previa del E.164 que
  se guardará; al cambiar de país se recorta si excede el máximo.
- **Verificación**: api-gateway jest **19/19** (flujo setup completo:
  creación con bcrypt, token inválido, validaciones, normalización
  E.164, carrera entre pestañas, cuenta existente sin setup); pytest
  **168/168** (sin cambios Python); `tsc --noEmit` ✓; `nest build` ✓;
  `vite build` ✓; e2e `06-google-auth.mjs` ampliado con chequeo de
  `POST /auth/google/complete` → 400 con `setup_token` inválido.
- **Despliegue y verificación en producción** (main `0eb8c24`):
  `check-prod-google.mjs` **9/9** (login/register renderizan, botón
  Google visible, bundle con `GoogleSetupPanel`, `/auth/google/complete`
  → 400 por token inválido y por teléfono inválido, `/auth/google` → 401
  con credencial falsa, login por contraseña OK, sin pageerror) +
  batería de regresión completa **25/25** (`check-prod` 7,
  `check-prod-report` 7, `check-prod-env` 9, `check-prod-forecast` 4,
  `check-prod-m5`   7) = **34/34**. El flujo feliz con una cuenta Google
  real (token de Google → panel → crear cuenta) queda cubierto por los
  tests unitarios round-trip; requiere una cuenta Google real para
  probarlo manualmente (GSI403 bloquea localhost).
- **Despliegue del campo de teléfono con selector de país** (main
  `81680c2`): `check-prod-google.mjs` ampliado a **12/12** (añade:
  bundle con `phone-country-select`, E.164 con espacios/paréntesis pasa
  la validación hasta el chequeo del token, número sin código de país →
  400 "El teléfono debe incluir el código de país…") + `check-prod`
  **7/7** de regresión. Verificado en prod con curl: `4242987214` → 400
  pidiendo código de país; `+58 (424) 298-7214` → normaliza y avanza al
  token (quedando `+584242987214`).

### 2026-09-28 — Módulo 5 (5.1–5.6) y pronóstico mensual 3.1/3.2 (`dev` → `main`)

**Módulo 5 — Aptitud y escenarios territoriales** (6 productos nuevos):

- **ms-erosion**: `GET /erosion/capability-future` (**5.1**) — clase de
  capacidad de uso actual vs escenario CMIP6 ≈2040 (horizonte 2036–2045):
  la erosividad R escala con la precipitación proyectada (R' = R·P'/P),
  K/LS/C/P constantes, con subclases, usos permitidos, medidas y
  limitaciones; `GET /erosion/degradation` (**5.3**) — razón A/T
  (pérdida RUSLE / tolerable 10 t/ha/año): <0.3 Leve, <0.7 Moderada,
  <1 Fuerte, ≥1 Severa, con interpretación y recomendaciones por banda.
  Env `FORECAST_SERVICE_URL` (render.yaml).
- **ms-hydrology**: `GET /hydrology/flood-risk` (**5.2**) — pendiente de
  la cuadrícula de elevación 3×3 (Open-Meteo Elevation), P95 de 90 días
  de archivo y escurrimiento SCS-CN al P95 ponderado por días lluviosos →
  probabilidad heurística (Baja/Media/Alta/Muy alta); `GET
  /hydrology/runoff-modules` (**5.4**) — CN bajo AMC I/II/III (fórmulas
  NRCS: CN_I=4.2·CN/(10−0.058·CN), CN_III=23·CN/(10+0.13·CN)) sobre la
  climatología mensual NASA POWER → 12 meses de escurrimiento;
  la cuadrícula de elevación tiene **respaldo Open-Elevation** cuando
  Open-Meteo responde 429 desde las IPs de Render (detectado en el smoke
  de producción); `GET /hydrology/future-flow` (**5.6**) — precipitación mensual escalada
  con el delta CMIP6 → escorrentía → caudal específico presente vs futuro
  en l/s/km² (modelo conceptual, no medido). Env `FORECAST_SERVICE_URL`.
- **ms-forecast**: `GET /forecast/niche` (**5.5**) — 10 cultivos con
  rangos indicativos FAO (temperatura/precipitación anual), score 0–100
  (≥80 Muy adecuado, ≥60 Adecuado, ≥40 Limitado) con factores
  limitantes; fuera del rango el score cae linealmente hasta 0 a media
  anchura de rango.
- **Frontend**: TerritorialPlanningPage con tarjetas `cap-future-card`,
  `flood-card`, `degradation-card`, `runoff-mod-card`, `niche-card`,
  `future-flow-card` (6 llamadas en paralelo sobre la primera parcela,
  badge `n-def` por fallo individual, fuente "Datos reales · CMIP6 ≈2040 ·
  NASA POWER"); `parcelCentroid` robusto ante geometrías mal anidadas
  (mismo bug de "Lote Prod" que ya afectaba al informe); clientes en
  `api.ts` con timeouts.

**Pronóstico mensual 12 meses (3.1/3.2)**:

- **ms-forecast**: `GET /forecast/monthly` — serie en 3 tramos con
  `basis` explícito por punto: **short** (meses 1–2: mezcla de previsión
  Open-Meteo real ≤16 días extrapolada al mes con la climatología),
  **medium** (meses 3–6: climatología NASA POWER) y **long** (meses
  7–12: climatología × deltas CMIP6). Nuevo `app/services/power.py`
  (NASA POWER con T2M/T2M_MAX/T2M_MIN/PRECTOTCORR, caché por ubicación)
  y `fetch_forecast_days` en `sources.py`; si falta la previsión o CMIP6
  degrada a climatología sin romper el producto.
- **Frontend**: AnalyticsPage — tarjeta `monthly-card` con 2 gráficas de
  barras (precipitación y temperatura media) coloreadas por `basis` y
  leyenda; filas `Pronostico_mensual` en CSV/XLSX y sección con gráfica +
  caja "qué significa esto" en el PDF de análisis.

**Verificación**: pytest 168/168 en los 9 servicios Python (erosion 37,
hydrology 41, forecast 38, et 25, planning 22, stats 13, climate 10,
crop-health 7, soil 5); `tsc --noEmit` ✓; endpoints 5.1/5.2/5.3/5.4/5.5/
5.6 y /forecast/monthly verificados en vivo contra los servicios locales
con datos reales (Open-Meteo, NASA POWER, CMIP6).

**Despliegue y verificación en producción** (commits `fa27a4f` +
`acf7c6f`, main `6a9e76c`): los 7 endpoints nuevos responden **200**
(monthly, niche, capability-future, degradation, flood-risk —con el
respaldo Open-Elevation—, runoff-modules, future-flow); batería prod:
`check-prod-report` **7/7**, `check-prod` **7/7**, `check-prod-env`
**9/9**, `check-prod-forecast` **4/4** y el nuevo `check-prod-m5`
**7/7** (6/6 tarjetas del Módulo 5 con datos reales en la UI,
`monthly-card` con estado real y 2 gráficas, sin pageerror). Fix del
dangling `waitForEvent` en `check-prod-report` (mismo patrón que ya
corrigió `check-export`). Docker desinstalado de la máquina: la
verificación de UI se hace contra producción (sin BD local no hay login
local); los servicios Python se prueban con pytest y los backends en vivo
con curl.

### 2026-09-28 — Informe completo en producción + hardening (`dev` → `main`)

**Informe completo PDF** (`informe-completo-YYYY-MM-DD.pdf`, botón
`export-full-report` en el Dashboard): genera **10 gráficas** (área por
cultivo, lluvia 7 días, SPI, NDVI línea, pérdida vs tolerable, humedad por
capas, balance de embalses, rendimiento FAO, alertas, aptitud) y secciones
con cajas **"QUE SIGNIFICA ESTO"** en lenguaje sencillo para campesinos;
recorre los servicios en paralelo con `guard` (timeout por servicio) para
degradar sin romper el documento.

**Hardening (fallos reales detectados en producción):**

- `fullReport.centroid` ahora acepta geometrías **mal anidadas** (la parcela
  "Lote Prod" de producción tenía `coordinates` como ring plano): antes
  `for (const [l,c] of t)` recibía números y explotaba con
  `.for is not iterable` (stack: `centroid ← parcelInput ← parcels.map`).
  Valida puntos numéricos y cae a centro por defecto. Reproducido 1:1 en
  Node con la misma geometría.
- `parcelsAPI.getAll` con `timeout: 20000` (axios no tenía timeout y podía
  colgar infinitamente con la BD de Render fría) + hasta **3 reintentos**
  con backoff de 6 s en `fullReport` y guard de 15 s sobre `refreshAlerts`.
- Mensaje claro cuando no cargan las parcelas ("servidor ocupado…") y
  `console.error('[fullReport]', e)` para diagnóstico.
- `check-export`: `waitForEvent` con `.catch` inmediato (evitaba unhandled
  rejection que rompía el runner cuando una descarga tardaba).

**Verificación en producción** (tras deploy `d8ff0fb`): `check-prod-report`
**7/7** (informe descarga + title/description/og:image/JSON-LD + gateway
/parcels 200 + sin pageerror), `check-prod` **7/7**, `check-prod-env`
**9/9**, `check-prod-forecast` **4/4**.

### 2026-09-28 — Fase 0: Exportación Excel, PDF visual con gráficas, informe completo y SEO (`dev`)

**Exportación Excel (SheetJS `xlsx` 0.18.5)** — `apps/web/src/lib/exporters.ts`
nuevo `downloadXLSX(sheets, filename)` (hojas múltiples con anchos de
columna). Botones nuevos con testid: `export-xlsx` (parcelas),
`export-xlsx-detail` (ficha de parcela), `export-alerts-xlsx` (alertas) y
`export-analytics-xlsx` (análisis, bloques por hoja). CSV/GeoJSON siguen
igual.

**PDF visual rediseñado** — `downloadPDFReport` ahora tiene cabecera con
marca, títulos de sección con marcador verde, tablas rayadas, gráficas de
barras (`drawBarChart`, admite valores negativos con barras rojas — SPI) y
**gráficas de línea** (`kind: 'line'`, polilínea con marcadores: NDVI),
pie de paginación `páginas` y cajas **"QUE SIGNIFICA ESTO"** (`plain`):
explicación en lenguaje sencillo pensado para campesinos (qué significa el
número, qué hacer). Gráficas nuevas en ficha de parcela (textura; pérdida
vs. tolerable) y en análisis (SPI histórico, precipitación, rendimiento).

**Informe completo `informe-completo-YYYY-MM-DD.pdf`** — nuevo
`apps/web/src/lib/fullReport.ts` + botón `export-full-report` en el
Dashboard. Recorre **todos los servicios en paralelo** (con `guard` de
timeout y degradación: cada sección se omite si su servicio no responde):
parcelas, clima hoy, pronóstico 7 días, SPI/GDD/CMIP6, satélite NDVI
(línea), RUSLE + capacidad USDA, humedad por capas (4.4), escurrimiento +
balance de embalses (4.5/4.6), estadísticas FAO/Banco Mundial, alertas
activas, aptitud territorial (planificación AHP), noticias (knowledge) y
plan de acción de la semana. **10 gráficas + cajas de interpretación** en
lenguaje llano; cubre así los seis bloques de servicios del PDF oficial.

**SEO** — `index.html`: title/description/keywords, canonical, robots,
Open Graph (+ `og:image`), Twitter Card, JSON-LD `SoftwareApplication`,
`noscript`. Archivos nuevos `public/robots.txt`, `public/sitemap.xml`
(8 URLs), `public/og-image.png` (46 KB, PIL) y `public/favicon.svg`.

**Responsive** — `AlertsPage`: cabecera con `flex-wrap` (390 px dejaba
`scrollWidth=436` con el botón Excel nuevo).

**Tests** — `check-export.mjs` **12/12** (incluye
`informe-completo-*.pdf`), nuevo `check-seo.mjs` **11/11**, E2E **92/92**,
`tsc --noEmit` limpio. Pendiente (pospuesto a petición): renombrar marca a
*DatoT* y Fase F (planes de servicio, hasta definir pagos).


### 2026-09-28 — Fase C: Módulo 4 Monitoreo de cultivos (productos 4.2/4.4/4.5/4.6, `dev`)

**ms-climate (DINT-001)** — nuevo endpoint
`GET /api/v1/weather/soil-moisture?lat&lon&days`:

- **4.4 Humedad superficial** en capas 0–1 / 1–3 / 3–9 cm. Open-Meteo solo
  expone `soil_moisture_*` en series **horarias** (los parámetros diarios
  devuelven error), así que `get_soil_moisture()` promedia las horas por día
  y devuelve además el último valor horario (`current_pct`). Cache 3 h,
  502 si Open-Meteo falla. Esquema `SoilMoistureResponse`.
- Tests `tests/test_soil_moisture.py` (endpoint / 422 / 502) → **pytest 10/10**.

**ms-hydrology (DINT-004)** — nuevo router `app/routers/products.py`
(prefix `/api/v1/hydrology`, registrado en `main.py`):

- **4.6 / 5.4 Escurrimiento superficial** `GET /runoff?lat&lon&soil_type&days&cn`:
  método **SCS-CN (USDA-NRCS)** con `S = 25400/CN − 254` y
  `Q = (P − 0.2S)²/(P + 0.8S)`; CN de cultivo en hileras (A:60, B:72,
  C:81, D:88) según grupo hidrológico derivado de la textura USDA
  (`water_products.HSG_BY_TEXTURE`); clasificación Bajo/Moderado/Alto/
  Muy alto (<2/<10/<25/≥25 mm) y recomendaciones por intensidad.
- **4.5 Embalses** `GET /reservoir/balance?lat&lon`: balance
  **precipitación − ET0** sobre 30 días pasados (archivo Open-Meteo) y 7
  pronosticados; ET0 por **Hargreaves (FAO-56)** con radiación
  extraterrestre Ra calculada en `water_products.extraterrestrial_radiation`
  (modelo propio, documentado como no-medido en `sources`).
- Nuevos módulos `app/services/met_client.py` (cliente Open-Meteo con
  reintentos ante 429) y `app/services/water_products.py` (matemática
  SCS-CN / Hargreaves / balance).
- Tests `tests/test_products.py` (7 unidades + 6 API con clima simulado:
  Q de P=50/CN=70 ≈ 5.81 mm, tendencias Subiendo/Bajando, 502/422) →
  **pytest 27/27**.

**Frontend (`apps/web`)** — sección **"Monitoreo ambiental (Módulo 4)"**
en `CropHealthPage` con 4 tarjetas reales (centroid de la parcela,
`climateAPI.getSoilMoisture` / `hydrologyAPI.getRunoff` /
`hydrologyAPI.getReservoirBalance`, CORS `*` en ambos servicios):

- **4.2 Nutrientes** (`n-def-card`/`n-status`): estado de N por índice
  NDVI vs `optimalNdvi` del cultivo (Δ < −0.15 ⇒ deficiencia,
  Δ > +0.10 ⇒ exceso), etiquetado como *proxy satelital*.
- **4.4** (`sm-card`/`sm-pct`/`sm-source`/`sm-offline`): humedad actual
  % + capas del último día.
- **4.5** (`reservoir-card`/`reservoir-trend`): tendencia Subiendo/
  Estable/Bajando + balances 30d/7d, badge "modelo".
- **4.6** (`runoff-card`/`runoff-max`/`runoff-class`): Q máx. 7 d,
  clase, CN y grupo hidrológico, badge SCS-CN.

**Verificación**: `tsc --noEmit` limpio ·
`check-env.mjs` **9/9** con datos reales (N=Deficiencia, humedad 16.6 %,
tendencia Bajando, Q=0 Clase Bajo) · **E2E 92/92**.

---

### 2026-09-28 — Fase B: Módulo 2 Conservación de Suelos (productos 2.1–2.4, `dev`)

**Servicio ms-erosion (SCIP-002)** — nuevo endpoint
`GET /api/v1/erosion/capability?lat&lon&crop_id&soil_type`:

- **2.2 Clasificación de capacidad de uso** clase I–VIII según metodología
  USDA (Handbook 210), con reglas documentadas en
  `app/services/capability.py`: matriz pendiente × erosión (A vs tolerable
  T=10), piso climático (<500 mm ⇒ mínimo III), VIII si A>5·T,
  VII si precip<200 mm; subclases **e** (erosión), **s** (suelo),
  **c** (clima).
- **2.1 Medidas prácticas** (`conservation_measures`): catálogo que crece
  con la clase (cobertura, contorno, barreras, terrazas, siembra directa,
  reforestación, enmiendas según limitaciones).
- **2.4 Limitantes y manejo** (`limitations_text` + `USES` por clase).
- Reutiliza el pipeline RUSLE real (R=archivo, K=SoilGrids, LS=elevación).
- **pytest30/30** (16 nuevos: clases límite, subclases, medidas
  crecientes, endpoint mockeado, 502/422).

**Frontend** — nueva pestaña **"Conservación de Suelos"**
(`/soil-conservation`, ruta en App.tsx, ícono Mountain en Sidebar tras
Agua y Riego): selector de parcela + 4 tarjetas numeradas como el PDF
(`capability-card` 2.2 con clase USDA y chips de subclase, `measures-card`
2.1, `loss-card` 2.3 RUSLE con factores R/K/LS/C/P, `limitations-card`
2.4), badges `soilcap-source`/`soilcap-offline`/`soilcap-loading`,
`erosionAPI.getCapability` en api.ts.

**Tests**: navegador `check-soilcap.mjs` **8/8** (clase III real para
Parcela SinWebGL,4 medidas,2 limitantes, A=11.04), tsc 0, E2E **92/92**.

### 2026-09-28 — Fase A: Exportación CSV/PDF/GeoJSON (PDF requisito 12, rama `dev`)

**Nuevo módulo `apps/web/src/lib/exporters.ts`** con `rowsToCSV`,
`downloadCSV` (BOM UTF-8), `downloadGeoJSON` (FeatureCollection con
propiedades de parcela), `downloadPDFReport` (jsPDF: secciones con
filas clave/valor, saltos de página automáticos) y `today`.

**Botones de exportación** (testids `export-*`):

- **Mis Parcelas**: `export-csv` (CSV con centroide lat/lon),
  `export-geojson` (polígonos + atributos).
- **Detalle de parcela**: `export-pdf` (ficha PDF: parcela, clima actual,
  propiedades SoilGrids, factores RUSLE + recomendaciones) y
  `export-csv-detail` (CSV por secciones).
- **Análisis**: `export-analytics-csv` (índices SPI/GDD/2040, rendimiento
  CO/VE, clima7 días).
- **Alertas**: `export-alerts-csv` (tipo, severidad, mensaje,
  recomendación).

**Dependencia**: `jspdf` en apps/web.

**Tests**: `check-export.mjs` **6/6** (evento de descarga real por
navegador, nombres de archivo verificados); tsc 0; E2E **92/92**
(fix de overflow móvil con `flex-wrap` en cabeceras de Parcels/Analytics).

### 2026-09-27 — Analytics: clima 7 días por parcela (fix, rama `dev`)

**Bug:** "Clima 7 días" en AnalyticsPage consultaba coordenadas fijas de
Bogotá (4.71, −74.07) ignorando las parcelas del usuario.

**Fix:** usa el helper compartido `resolveLocation` (parcela con
geometría → geolocalización del navegador → Bogotá) igual que Dashboard
y WeatherPage; el bloque de índices (SPI/GDD/2040) reutiliza
`getLocationFromParcels` para el mismo criterio. La tarjeta ahora muestra
la ubicación (`data-testid="weather-location"`, p. ej. "Parcela
SinWebGL"); la recarga espera a que `fetchParcels` resuelva antes del
fetch del clima.

**Tests:** check navegador `check-weather-loc.mjs` 4/4 (ubicación = nombre
de parcela, no Bogotá), tsc 0, E2E 92/92.

### 2026-09-27 — Nuevo servicio ms-stats (DINT-005, rama `dev`)

**Nuevo servicio Python `services/ms-stats` (puerto 8005):** agente
Agricultural Statistics con series reales de la **API del World Bank**
(gratis, sin clave; FAOSTAT bulk descartado por tamaño en plan free):

- `GET /api/v1/stats/yield?countries=CO,VE&start&end` — rendimiento de
  cereales (kg/ha) por país con **tendencia lineal** (mínimos cuadrados,
  kg/ha/año y %/año) y **anomalía z-score** del último valor (fase2 del
  plan DINT-005).
- `GET /api/v1/stats/indicators?country=CO&codes=...` — indicadores
  WB (rendimiento, producción, tierra agrícola, fertilizantes, VA %PIB).
- `GET /health` DINT-005; caché 24 h; 502 si WB no responde.

**Frontend (`AnalyticsPage`):** tarjeta "Rendimiento de cereales —
estadísticas nacionales" con tarjetas Colombia/Venezuela (último valor
kg/ha, píldora de tendencia %/año verde/roja, píldora de anomalía z) y
badges `stats-source`/`stats-offline`.

**Infra y docs:** `statsAPI` en `api.ts` (`VITE_STATS_URL`),
"Stats Service" en `serviceStatus.ts`, `VITE_STATS_URL` + servicio
`agriplatform-stats` en `render.yaml`, bloque `ms-stats` en
`docker-compose.yml`, Ventana 11 en `arrancar_todo.bat`, README (URLs,
estructura, ventanas 11/12).

**Tests:** pytest ms-stats **13/13** (tendencia, z-score, API mockeada,
validaciones); verificado local: CO 2024=4422 kg/ha (+2.24 %/año),
VE 2023=4080 kg/ha (+0.14 %/año), z≈1.3.

### 2026-09-27 — Nuevo servicio ms-erosion (SCIP-002, rama `dev`)

**Nuevo servicio Python `services/ms-erosion` (puerto 8012):** agente
Soil Erosion & Conservation con estimación RUSLE **A = R·K·LS·C·P**
(t/ha/año) usando solo fuentes gratuitas:

- **R** (erosividad): Wischmeier (1977) `R_US = 0.0483·P_cm^1.61` con
  conversión a SI ×17.02 (Renard & Freimund 1994) sobre la precipitación
  anual media real del archivo Open-Meteo (2005 → último mes completo).
- **K** (erodibilidad): nomograma W&S 1978 en forma SI de Renard et al.
  (1997) con textura + MO de **ms-soil/SoilGrids** (respaldo: composición
  por clase USDA).
- **LS** (topografía): gradiente real de elevación (Open-Meteo →
  Open-Elevation, mismo método SCIP-005) + longitud de ladera.
- **C/P**: tablas USLE por cultivo y práctica (contorno/fajas/terrazas).
- Clasificación Leve/Moderada/Severa/Extrema (umbrales5/12/50 t/ha/año,
  umbral tolerable10) + recomendaciones de conservación por nivel.
- `GET /api/v1/erosion/rusle` + `GET /health` SCIP-002.

**Frontend (`ParcelDetailPage`):** tarjeta "Erosión del Suelo (RUSLE)"
en la columna derecha: pérdida total + clasificación coloreada, grilla de
factores R/K/LS/C/P, aviso vs. umbral tolerable,2 recomendaciones y
badges `erosion-source`/`erosion-offline`/`erosion-loading`.

**Infra y docs:** `erosionAPI` en `api.ts` (`VITE_EROSION_URL`),
"Erosion Service" en `serviceStatus.ts`, `VITE_EROSION_URL` +
servicio `agriplatform-erosion` en `render.yaml`, bloque `ms-erosion` en
`docker-compose.yml`, Ventana10 en `arrancar_todo.bat`, README (URLs,
estructura, ventanas 10/11).

**Tests:** pytest ms-erosion **14/14** (fórmulas R/K/LS/C/P,
clasificación, API mockeada, consistencia A=R·K·LS·C·P, 422/502);
verificado local: A=4.91→0.49 t/ha/año con terrazas, K vía SoilGrids real.

### 2026-09-27 — Nuevo servicio ms-forecast (SCIP-003, rama `dev`)

**Nuevo servicio Python `services/ms-forecast` (puerto 8013):** agente
Climate Forecasting & Scenario Agent con tres endpoints de datos reales
(fuentes gratuitas, sin API key):

- `GET /api/v1/forecast/spi?lat&lon&scale&months` — **SPI** mensual
  (SPI-1/SPI-N) con ajuste gamma MLE por mes calendario (scipy) sobre el
  archivo histórico de Open-Meteo (2005 → último mes completo, caché 24 h).
  Clasificación WMO: normal / sequía moderada-severa-extrema / húmedo.
- `GET /api/v1/forecast/gdd?lat&lon&base` — **Grados-día** FAO de los
  próximos 7 días consumiendo el pronóstico de `ms-climate` (reutiliza sus
  respaldos ante 429 de Open-Meteo).
- `GET /api/v1/forecast/scenarios?lat&lon` — **Anomalía climática ≈2040**
  (2036-2045) vs. 2015-2024 vía Open-Meteo Climate API (CMIP6 best match):
  ΔTmax/ΔTmin y % de lluvia anual (caché 24 h). Verificado local:
  +0.67 °C Tmax, +0.73 °C Tmin, +2.3 % lluvia.
- `GET /health` → SCIP-003.

**Frontend (`AnalyticsPage`):** tres tarjetas nuevas con badge de origen —
Sequía (SPI-1) coloreada por clasificación WMO, GDD de la próxima semana y
Clima ≈2040 (CMIP6); coordenadas de la primera parcela (o Bogotá);
`forecast-source` / `forecast-offline` / `forecast-loading` para E2E.

**Infra y docs:** cliente `forecastAPI` en `api.ts` (`VITE_FORECAST_URL`),
"Forecast Service" en `serviceStatus.ts`, `VITE_FORECAST_URL` en
`render.yaml` + servicio `agriplatform-forecast`, bloque `ms-forecast` en
`docker-compose.yml`, Ventana 9 en `arrancar_todo.bat` y README (URLs,
estructura, ventanas 9/10 renumeradas).

**Tests:** pytest ms-forecast **14/14** (SPI sintético, GDD, API mockeada,
validaciones 422/502); `tsc --noEmit` 0 errores.

### 2026-09-27 — Pendiente con respaldo Open-Elevation (rama `dev`)

**ms-planning:** la API de elevación de Open-Meteo comparte host con el clima
(429 en Render) → si falla, `fetch_slope` usa **Open-Elevation** (mismo orden
de los 5 puntos); fallback final: neutro 70. Verificado: 2.7 % / 4.5 % reales
vía Open-Elevation; pytest 22/22.

### 2026-09-27 — Resiliencia climática: respaldos si Open-Meteo responde 429 (rama `dev`)

**Problema**: en Render (IP compartida) Open-Meteo devuelve **429 persistente**
→ clima actual y pronóstico caían a 502 en producción.

**ms-climate (DINT-001):**
- `_get_with_retry`: hasta 3 intentos ante 429/5xx con backoff (1.5s → 3s,
  respeta `Retry-After` hasta 10 s).
- **Fallback actual** → NASA POWER (dato diario con retraso de ~1-3 días,
  busca hoy, ayer, -2 y -3; `source: nasa_power (fecha)`).
- **Fallback pronóstico** → **met.no Locationforecast 2.0** (serie horaria
  ~90 h agregada a días calendario locales UTC-5; prob. de lluvia = fracción
  de horas mojadas; `source: met.no`).
- Nuevos parsers puros en `app/services/fallbacks.py` con pytest 7/7
  (mapeo NASA→current con conversión MJ→W/m², agregación met.no por día
  local, descarte de días casi vacíos).
- Verificado end-to-end con monkeypatch 429: actual→`nasa_power (2026-09-24)`,
  pronóstico→`met.no` (3 días reales).

### 2026-09-27 — Nuevo servicio ms-planning (SCIP-005, rama `dev`)

**Nuevo servicio Python `services/ms-planning` (puerto 8015):**
- `POST /api/v1/planning/rank` — aptitud multi-criterio (agua, suelo, clima,
  pendiente, mercado) de hasta 50 parcelas con **datos reales**:
  - suelo → `ms-soil` (SoilGrids); si no responde → pedotransfer por textura declarada;
  - clima → `ms-climate` (Open-Meteo); fallback neutro 70;
  - pendiente → **API de elevación gratuita de Open-Meteo** (gradiente entre
    centro y vecinos N/S/E/O, 5 puntos en una llamada); fallback neutro 70;
  - agua → método de riego de la parcela + lluvia actual;
  - mercado → índice heurístico por cultivo (tabla documentada).
  Respuesta en el mismo `shape` que espera la interfaz (score, suitability,
  crops, recommendation) y `meta.sources` con el conteo de fuentes reales.
- `POST /api/v1/planning/ahp` — pesos AHP por media geométrica + consistencia
  (lambda_max, CI, CR; consistente si CR < 0.10); valida matriz cuadrada 2-10
  con valores > 0 (422).
- `GET /health` (agente `SCIP-005`). Caché 10 min por punto (soil/clima/pendiente).
- Pytest **22/22** (AHP clásico de Saaty, errores de validación, scoring,
  rank con fuentes reales y fallbacks, normalización de pesos).
- Infra: `Dockerfile` (8015), bloque `ms-planning` en `docker-compose.yml`
  (con `SOIL_SERVICE_URL`/`CLIMATE_SERVICE_URL` internas), servicio
  `agriplatform-planning` en `render.yaml`, `arrancar_todo.bat`.

**Frontend:**
- `planningAPI` en `services/api.ts` (`VITE_PLANNING_URL`, timeout 60 s) +
  entrada "Planning Service" en `serviceStatus.ts`.
- `TerritorialPlanningPage`: las 5 zonas falsas ahora son **tus parcelas
  reales** evaluadas por el servicio (centroide del polígono → rank);
  badge `planning-source` "Datos reales · suelo · clima · pendiente" o
  `planning-offline` (fallback local), `planning-loading` y
  `planning-empty` (sin parcelas). Los sliders recalculan puntuación,
  aptitud y recomendación localmente con los criterios del servidor.
  (Fix: effect compatible con StrictMode de React 18 — sin `loadedRef`.)

### 2026-09-27 — Corrección de bugs críticos en ms-climate y ms-soil (rama `dev`)

**ms-climate (DINT-001, 8001):**
- **Roto desde fuera**: Open-Meteo ya no acepta `radiation` en `current` (400);
  se usa `shortwave_radiation` (actual y lectura del valor).
- `/weather/current` y `/weather/forecast` fallaban con `'dict' object has no
  attribute 'dict'` (el router llamaba `.dict()` a dicts planos): helper `_to_dict`.
- `/weather/historical` no cumplía `HistoricalResponse` (faltaba `latitude`/
  `longitude`) y NASA POWER devuelve `-999` en días sin dato: se sanitiza y
  se omiten días sin datos.
- `/weather/et0` devolvía `127733 mm` (Rn = -999 pasaba sin filtrar): ahora
  valida los campos requeridos y responde 502 con mensaje claro cuando NASA
  POWER aún no publica el día (retraso 1-2 días); et0 real con dato = 8.04 mm.

**ms-soil (DINT-003, 8003):**
- Unidades de materia orgánica: SoilGrids entrega SOC en g/kg (`target_units`),
  se etiquetaba como % — **23.2 → 2.32 %** (afectaba a la UI de suelo).

Verificado: pytest ms-climate 2/2, ms-soil 5/5; los 4 endpoints de clima 200.

### 2026-09-26 — Nuevo servicio ms-crop-health (DINT-007, rama `dev`)

**Nuevo servicio Python `services/ms-crop-health` (puerto 8014):**
- `GET /api/v1/crop-health/history?bbox=...` — serie NDVI/NDWI **real de Sentinel-2**
  (últimas escenas con nube < 30%, hasta 6 en paralelo, ventana de 60 días).
- `GET /api/v1/crop-health/latest?bbox=...` — última escena con NDVI/NDWI.
- Fuentes **gratuitas sin API key**: catálogo STAC Earth Search (AWS) + lectura
  de ventanas de los COG con rasterio/GDAL (bbox lon/lat → UTM). NDWI usa la
  fórmula de Gao (NIR-SWIR) para que coincida con los umbrales de "agua
  vegetal" de la interfaz. Caché 12 h con candado anti-stampede; bbox inválido
  → 422; STAC caído → 502. Pytest 7/7 (matemática de índices y bbox).
- Corrige Dockerfile de `ms-soil` (puerto 8004 → 8003 heredado de hidrología).

**Frontend:**
- `cropHealthAPI` en `services/api.ts` (`VITE_CROP_HEALTH_URL`, timeout 180 s) +
  entrada "Crop Health Service" en `serviceStatus.ts`.
- `CropHealthPage`: la serie sintética ahora es **fallback**; se consulta la serie
  real por bbox de la parcela y se muestra el badge `Sentinel-2 · fecha · nube%`
  (`ndvi-source`); si no hay escenas/conexión aparece "Datos estimados"
  (`ndvi-offline`). Mientras carga se muestra un placeholder pulsante.

### 2026-09-26 — Nuevo servicio ms-knowledge (DINT-006, rama `dev`)

**Nuevo servicio NestJS `services/ms-knowledge` (puerto 3014):**
- `GET /api/v1/knowledge/articles` — 10 artículos de capacitación, con filtros
  `?category=` y búsqueda `?q=` (título/resumen/contenido), ordenados por fecha.
- `GET /api/v1/knowledge/articles/:id` — artículo completo con `content` (404 si no existe).
- `GET /api/v1/knowledge/categories` — categorías con número de artículos.
- `GET /health` (agente `DINT-006`) + Swagger en `/api`.
- Base de conocimiento con **seed en código** (sin dependencia de BD): el servicio
  sigue disponible aunque la base de datos esté dormida en el plan gratuito.
- Infra: `Dockerfile` (3014), bloque `ms-knowledge` en `docker-compose.yml`,
  servicio `agriplatform-knowledge` en `render.yaml`, `arrancar_todo.bat`.

**Frontend:**
- `knowledgeAPI` en `services/api.ts` (`VITE_KNOWLEDGE_URL`) + entrada
  "Knowledge Service" en `serviceStatus.ts`.
- `NewsPage` carga los artículos reales del servicio; si no responde muestra los
  6 artículos locales de respaldo con badge "Fuente local" (`news-offline`),
  e indicador de carga (`news-loading`).

### 2026-09-26 — Nuevo servicio ms-soil (DINT-003, rama `dev`)

**Nuevo servicio Python `services/ms-soil` (puerto 8003):**
- `GET /api/v1/soil/properties` — textura USDA, pH, materia orgánica, capacidad
  de campo (FC), punto de marchitez (WP) y humedad en profundidad.
- `GET /api/v1/soil/moisture` — humedad real por capas desde Open-Meteo (sin API key).
- `GET /api/v1/soil/balance` — balance hídrico: FC, WP, humedad actual, déficit en
  mm, agotamiento % y estado (`optimal`/`alert`/`stress`). **Responde en <2 s**:
  usa SoilGrids solo si está cacheado y lo recalienta en segundo plano.
- `GET /api/v1/soil/crops/{crop_id}/requirements` — requerimientos hídricos por
  cultivo (maíz, arroz, papa, tomate, frijol, café, cacao, yuca, plátano, sorgo).
- **Fuentes**: SoilGrids/ISRIC (textura real, sin clave) con caché de 30 días y
  caché negativa de 10 min (ISRIC limita a ~2 consultas), **fallback pedotransfer
  USDA** por tipo de suelo, Open-Meteo para humedad. Pytest 5/5.
- Infra: `Dockerfile`, bloque en `docker-compose.yml`, `start_soil.bat`,
  `arrancar_todo.bat` (Soil:8003), servicio `agriplatform-soil` en `render.yaml`.

**Frontend:**
- `soilAPI` en `services/api.ts` (usa `VITE_SOIL_URL`, 30 s timeout) + entrada
  "Soil Service" en `serviceStatus.ts`.
- `IrrigationPage` — pestaña *Balance Hídrico*: carga balance real de ms-soil
  (fallback local si el servicio no responde); nueva pestaña *Balance* con
  botón "Cargar datos de una parcela" y badge de origen (`open-meteo`/`pedotransfer`).
- `ParcelDetailPage` — muestra textura USDA, pH y materia orgánica
  (`data-testid="soil-props"`).

### 2026-09-25 — Fase de persistencia, seguridad y despliegue (rama `dev`)

**Backend (api-gateway):**
- Persistencia real en PostgreSQL con TypeORM: entidades `User` y `Parcel`
  (antes todo en `Map` de memoria — se perdía al reiniciar).
- Contraseñas con **bcrypt** (10 rondas; antes SHA-256 sin sal).
- Nuevo endpoint `POST /api/v1/auth/change-password` (antes simulado en el
  navegador con `localStorage`).
- Seed de usuarios demo (solo desarrollo) asíncrono con hash bcrypt al arrancar;
  en producción se desactivan las cuentas demo existentes.
- `DATABASE_URL` con reintentos y fail-fast si falta (ver `.env.example`).

**Servicio de asesoría (ms-advisory):**
- Entidad `Alert` persistida en PostgreSQL (antes solo caché en memoria).
- Nuevas reglas: `heat_warning` (>30 °C), `low_humidity` (<30 %),
  `heavy_rain` (>20 mm); títulos en español.
- Dedupe: no duplica alertas del mismo tipo/parcela en ventana de 6 h.
- `POST /alerts/dismiss/:id` persistente (`is_dismissed` en BD).

**Frontend:**
- `alertStore` híbrido: alertas del servidor + generación local como respaldo
  (si advisory cae, sigue funcionando).
- Settings → Cambiar contraseña llama a la API real.
- **Mapas satelitales reales (sin WebGL)**: MapLibre/WebGL sustituido por
  **Leaflet + imágenes Esri World Imagery** (raster, gratuitas, sin API key):
  - `PolygonDrawMap` y `MapView` usan teselas de satélite con capa de
    etiquetas encima; misma interacción (clic = punto, clic derecho =
    deshacer, doble clic = terminar, área en ha).
  - Funciona con **aceleración por hardware desactivada** (escenario que
    antes mostraba pantalla en blanco): verificado con
    `--disable-3d-apis --disable-gpu` — 8/8 comprobaciones.
  - Se eliminó `maplibre-gl` (dep) y `webgl.ts` (detección innecesaria);
    `ErrorBoundary` global se conserva como red de seguridad.
- Fix `PolygonDrawMap`: la atribución tapaba el botón «Terminar» en móvil;
  atribución ahora en el panel de info (© Esri · Maxar).
- **Ubicación real en lugar de «Bogotá (default)»**: nueva prioridad en
  `resolveLocation()` — parcela con geometría → **geolocalización del
  navegador** (un solo pedido de permiso por sesión, cacheado, timeout 8 s) →
  Bogotá solo como último recurso. Aplica en Dashboard, alertas y Pronósticos.

**Despliegue (Render):**
- `render.yaml` con **Postgres gratis** (`databases:`) + `DATABASE_URL`
  inyectado a `agriplatform-api` y `agriplatform-advisory`.
- Build con `npm install --include=dev` (con `NODE_ENV=production` npm omite
  devDependencies y `nest` no se encontraba).

**Pruebas:**
- Runner E2E incluido en el repo: `npm run test:e2e`
  (Playwright, 6 suites, **92 aserciones — todas en verde**).
- Suites 01/02/06 ajustadas: login propio por suite, reintentos de dibujo en
  mapa frío y aserciones de Google adaptables a la configuración.
- Verificado en runtime: login bcrypt, parcelas y alertas **persisten tras
  reinicio**, cambio de contraseña real, dedupe y dismiss permanentes.

## Solución de Problemas

### Error: "Node.js no está instalado"
```bash
# Verificar si está instalado
node --version
# Si no funciona, reinstalar Node.js desde https://nodejs.org/
```

### Error: "Python no está instalado"
```bash
# Verificar
python --version
# Si no funciona, reinstalar desde https://python.org/
# IMPORTANTE: Marcar "Add Python to PATH"
```

### Error: "Cannot find module" en API Gateway
```bash
cd services\api-gateway
npm install
```

### Error: "No module named 'fastapi'" en servicios Python
```bash
cd services\ms-evapotranspiration
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```

### Puerto ya en uso
```bash
# Verificar qué proceso usa el puerto
netstat -ano | findstr :3000
# Matar proceso (reemplazar PID)
taskkill /PID <numero-proceso> /F
```

### Frontend no carga
```bash
cd apps\web
npm install
npm run dev
```

## Tecnologías Utilizadas

### Backend
- **NestJS:** API Gateway y servicios de negocio
- **Python/FastAPI:** Servicios científicos (ET, Hidrología)
- **PostgreSQL + PostGIS:** Base de datos geoespacial
- **Redis:** Caché
- **Apache Kafka:** Mensajería entre servicios

### Frontend
- **React 18:** Framework UI
- **TypeScript:** Tipado estático
- **Vite:** Build tool
- **TailwindCSS:** Estilos
- **Leaflet + Esri World Imagery:** Mapas satelitales (raster, sin WebGL)
- **Recharts:** Gráficos
- **Zustand:** Estado global

### APIs Externas (Gratuitas)
- **NASA POWER:** Datos climáticos globales
- **Open-Meteo:** Pronóstico del tiempo
- **USGS Water Services:** Datos de ríos en tiempo real
- **Sentinel Hub:** Imágenes satelitales (requiere registro)

## Comandos Útiles

```bash
# Tests unitarios del backend (auth + Google OAuth)
cd services\api-gateway && npx jest --runInBand

# Tests de Python (41 tests: clima, FAO-56, hidrología)
cd services\ms-climate && venv\Scripts\python -m pytest tests/ -v
cd services\ms-evapotranspiration && venv\Scripts\python -m pytest tests/ -v
cd services\ms-hydrology && venv\Scripts\python -m pytest tests/ -v

# E2E con navegador real (Playwright) — requiere servicios arriba
# Suites: login/parcelas/riego, páginas, móvil 390px, overflow, desktop, Google auth
npm run test:e2e          # todas las suites (92 aserciones)
npm run test:e2e -- 01    # solo la suite 01 (filtros por número)
npx playwright install chromium   # una sola vez, descarga el navegador

# Typechecks
cd apps\web && npx tsc --noEmit
cd services\api-gateway && npx tsc --noEmit

# Lint
cd services\api-gateway && npx eslint "src/**/*.ts"
```

## Notas Importantes

1. **No se requiere Docker** para desarrollo local - todos los servicios corren directamente
2. Los servicios Python usan **uvicorn** con `--reload` para desarrollo hot-reload
3. El frontend se ejecuta en **puerto 5173** y redirige `/api` al gateway en puerto 3000
4. Los servicios Python pueden tardar 2-3 segundos en iniciar
5. Para detener: simplemente cierra las ventanas de comandos
