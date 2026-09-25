# Plataforma Agrícola Multi-Agente

Sistema completo de gestión agrícola con módulo de agua y riego.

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

### Opción 1: Usar script automático (Recomendado)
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
| Frontend | http://localhost:5173 | Aplicación web principal |
| API Gateway | http://localhost:3000 | API principal (auth, parcels) |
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
│   └── web/                    # Frontend React
│       └── src/
│           ├── pages/          # Páginas de la aplicación
│           ├── components/     # Componentes reutilizables
│           ├── services/       # Clientes API
│           └── stores/         # Estado (Zustand)
├── services/
│   ├── api-gateway/            # API Gateway (NestJS)
│   ├── ms-climate/             # Servicio Climático (Python)
│   ├── ms-evapotranspiration/  # ET FAO-56 (Python)
│   ├── ms-hydrology/           # Hidrología USGS (Python)
│   └── ms-advisory/            # Servicio de Asesoría (NestJS)
├── infra/
│   └── init-scripts/           # Scripts de base de datos
├── iniciar.bat                 # Script de inicio Windows
└── docker-compose.yml          # Infraestructura (opcional)
```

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
# Ver logs del API Gateway
cd services\api-gateway && npm run start:dev

# Ejecutar tests de ET
cd services\ms-evapotranspiration && python -m pytest tests/ -v

# Ejecutar tests de Hidrología
cd services\ms-hydrology && python -m pytest tests/ -v

# Verificar compilación del frontend
cd apps\web && npx tsc --noEmit

# Limpiar caché de npm
cd services\api-gateway && rmdir /s /q node_modules && npm install
```

## Notas Importantes

1. **No se requiere Docker** para desarrollo local - todos los servicios corren directamente
2. Los servicios Python usan **uvicorn** con `--reload` para desarrollo hot-reload
3. El frontend se ejecuta en **puerto 5173** y redirige `/api` al gateway en puerto 3000
4. Los servicios Python pueden tardar 2-3 segundos en iniciar
5. Para detener: simplemente cierra las ventanas de comandos
