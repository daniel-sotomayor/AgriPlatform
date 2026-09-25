# Plataforma Agrícola Multi-Agente

Sistema completo de gestión agrícola con módulo de agua y riego.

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

## Iniciar el Sistema

### Opción 1: Scripts por servicio (Recomendado)

Infraestructura (PostgreSQL, Redis, Kafka) con Docker:
```bash
docker-compose up -d
```

Luego doble clic en cada launcher (o `arrancar_todo.bat`):
```bash
start_gateway.bat      # API Gateway (3000)
start_frontend.bat     # Frontend (5173)
start_climate.bat      # Clima (8001)
start_et.bat           # Evapotranspiración (8011)
start_hydro.bat        # Hidrología (8004)
start_advisory.bat     # Asesoría (3012)
```

### Opción 2: Usar script automático
```bash
# Desde la carpeta raíz del proyecto (Proyecto)
doble-clic-en: iniciar.bat
```

### Opción 2: Iniciar manualmente cada servicio

Abrir **5 ventanas de comandos (CMD)** separadas:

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

**Ventana 5 - Frontend (Puerto 5173):**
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
| Climate API | http://localhost:8001 | Datos climáticos |
| ET API | http://localhost:8011 | Evapotranspiración FAO-56 |
| Hydrology API | http://localhost:8004 | Datos de ríos USGS |
| API Docs (ET) | http://localhost:8011/docs | Swagger UI |
| API Docs (Hydrology) | http://localhost:8004/docs | Swagger UI |

## Usuario de Prueba

| Campo | Valor |
|-------|-------|
| Email | daniel@agriplatform.com |
| Contraseña | Daniel.123 |
| Rol | Agricultor |

También hay botones de acceso rápido de demo en la pantalla de login (Agricultor, Gobierno, Admin).

## Login con Google (opcional)

El sistema soporta **"Continuar con Google"** (Google Identity Services). Si no se configura, el botón simplemente no se muestra y el login con correo/contraseña sigue funcionando.

1. En [Google Cloud Console](https://console.cloud.google.com/apis/credentials) crea credenciales → **ID de cliente OAuth** → tipo **Aplicación Web**
2. En **Orígenes de JavaScript autorizados** añade exactamente: `http://localhost:5173`
3. Copia el Client ID (termina en `.apps.googleusercontent.com`) en **dos** lugares:
   - `services/api-gateway/.env` → `GOOGLE_CLIENT_ID=...`
   - `apps/web/.env` → `VITE_GOOGLE_CLIENT_ID=...` (crea el archivo desde `apps/web/.env.example`)
4. Reinicia gateway y frontend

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
│   └── ms-advisory/            # Servicio de Asesoría (NestJS)
├── infra/
│   └── init-scripts/           # Scripts de base de datos
├── tests/
│   └── e2e/                    # Suites E2E de navegador (6 archivos)
├── start_*.bat                 # Launchers por servicio (Windows)
├── arrancar_todo.bat           # Lanza todo junto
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
- Para activar Google login en la nube: añadir `https://agriplatform-web.onrender.com` a *Authorized JavaScript origins* en Google Cloud Console (APIs & Services → Credentials).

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
- **MapLibre GL:** Mapas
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

# E2E con navegador real (requiere servicios arriba)
# Suites: login/parcelas/riego, páginas, móvil 390px, overflow, desktop, Google auth
node <ruta-a-browser.mjs> --session qa1 --script tests/e2e/01-login-parcels-irrigation.mjs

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
