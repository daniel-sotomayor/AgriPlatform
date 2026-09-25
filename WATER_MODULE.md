# MÓDULO 1: AGUA Y RIEGO

## Productos Implementados

### 1.1 Cálculo de Necesidades de Riego (Diario/Mensual)
- **Fórmula:** FAO-56 Penman-Monteith
- **Endpoint:** POST `/api/v1/et0` (SCIP-001)
- **Frontend:** Pestaña "Calculadora FAO-56"
- **Funcionalidades:**
  - Cálculo de ET₀ con 8 parámetros climáticos
  - Coeficientes Kc para 10 cultivos
  - Interpolación por etapa de crecimiento
  - Cálculo de ETc (evapotranspiración del cultivo)
  - Conversión a volumen por hectárea (litros, m³)

### 1.2 Alertas de Riego
- **Endpoint:** POST `/api/v1/alerts/check` (BUSL-001)
- **Frontend:** Pestaña "Alertas de Riego"
- **Tipos de alerta:**
  - Humedad del suelo bajo umbral crítico
  - Estrés por calor (>35°C)
  - Riesgo de helada (<2°C)
  - Viento alto (>10 m/s)
  - Escasez de agua en ríos
  - Lluvia esperada (posponer riego)

### 1.3 Estimación de Volumen Total del Ciclo
- **Endpoint:** GET `/api/v1/irrigation/volume` (SCIP-001)
- **Frontend:** Integrado en Calculadora
- **Conversión:** mm → litros/m² → litros/ha → m³/ha
- **Eficiencia por método:**
  - Goteo: 90%
  - Aspersión: 75%
  - Superficie: 60%
  - Inundación: 50%
  - Pivote Central: 80%

### 1.4 Caudal Multitemporal en Ríos
- **Endpoint:** GET `/api/v1/sites/{id}/statistics` (DINT-004)
- **Frontend:** Pestaña "Caudales de Ríos"
- **Funcionalidades:**
  - Datos históricos USGS Water Services
  - Estadísticas: promedio, mínimo, máximo, percentiles
  - Clasificación para riego (Abundant/Normal/Low/Critical)
  - Proyecciones futuras (baseline/optimista/pesimista)

## Servicios Backend

| Servicio | Puerto | Tecnología | Archivo |
|----------|--------|------------|---------|
| SCIP-001 | 8011 | Python/FastAPI | `services/ms-evapotranspiration/` |
| DINT-004 | 8004 | Python/FastAPI | `services/ms-hydrology/` |
| BUSL-001 | 3012 | NestJS | `services/ms-advisory/` |
| DINT-001 | 8001 | Python/FastAPI | `services/ms-climate/` |

## Cultivos Soportados

| Cultivo | Kc Inicial | Kc Medio | Kc Final | Ciclo (días) |
|---------|-----------|----------|----------|--------------|
| Maíz | 0.30 | 1.15 | 0.65 | 120 |
| Arroz | 1.05 | 1.20 | 0.90 | 150 |
| Papa | 0.50 | 1.15 | 0.75 | 120 |
| Tomate | 0.60 | 1.15 | 0.80 | 135 |
| Frijol | 0.40 | 1.10 | 0.60 | 90 |
| Café | 0.50 | 1.05 | 0.90 | 365 |
| Cacao | 0.50 | 1.00 | 0.85 | 365 |
| Yuca | 0.40 | 1.05 | 0.70 | 365 |
| Plátano | 0.40 | 1.20 | 1.00 | 365 |
| Sorgo | 0.35 | 1.10 | 0.55 | 120 |

## Usuario de Prueba

- **Email:** daniel@agriplatform.com
- **Contraseña:** Daniel.123
- **Rol:** Agricultor

## Inicio Rápido

```bash
# Windows
start.bat

# O manualmente:
# Terminal 1 - API Gateway
cd services/api-gateway && npm run start:dev

# Terminal 2 - Climate
cd services/ms-climate && uvicorn app.main:app --port 8001 --reload

# Terminal 3 - Evapotranspiración
cd services/ms-evapotranspiration && uvicorn app.main:app --port 8011 --reload

# Terminal 4 - Hidrología
cd services/ms-hydrology && uvicorn app.main:app --port 8004 --reload

# Terminal 5 - Frontend
cd apps/web && npm run dev
```

## URLs de Acceso

- **Frontend:** http://localhost:5173
- **API Gateway:** http://localhost:3000
- **Swagger ET:** http://localhost:8011/docs
- **Swagger Hydrology:** http://localhost:8004/docs
