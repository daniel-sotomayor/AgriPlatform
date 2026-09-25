# PLAN DE ACCIÓN DETALLADO - SISTEMA MULTI-AGENTE AGRÍCOLA

> **Versión:** 2.0  
> **Fecha:** Agosto 2026  
> **Estado:** Plan Maestro de Ejecución  
> **Alcance:** 17 Agentes Autónomos - Desarrollo Integral MVP

---

## Tabla de Contenidos

1. [Resumen Ejecutivo](#1-resumen-ejecutivo)
2. [Matriz de Dependencias entre Agentes](#2-matriz-de-dependencias-entre-agentes)
3. [Plan Detallado por Agente](#3-plan-detallado-por-agente)
4. [Cronograma Maestro de Ejecución](#4-cronograma-maestro-de-ejecución)
5. [Estándares de Documentación Técnica](#5-estándares-de-documentación-técnica)
6. [Protocolos de Comunicación entre Agentes](#6-protocolos-de-comunicación-entre-agentes)
7. [Protocolos de Mano de Obra entre Agentes](#7-protocolos-de-mano-de-obra-entre-agentes)
8. [Monitoreo y Observabilidad](#8-monitoreo-y-observabilidad)
9. [Gestión de Riesgos por Agente](#9-gestión-de-riesgos-por-agente)
10. [Criterios de Aceptación y Validación](#10-criterios-de-aceptación-y-validación)

---

## 1. Resumen Ejecutivo

### 1.1 Objetivo del Plan

Este plan de acción proporciona una hoja de ruta detallada y estructurada para el desarrollo autónomo de cada uno de los 17 agentes del sistema multi-agente agrícola. El plan garantiza:

- **Ejecución Secuencial:** Cada agente sigue un flujo lógico de desarrollo que respeta dependencias
- **Progreso Constante:** Hitos claros y medibles para cada fase
- **Escalabilidad:** Diseño modular que permite crecimiento futuro
- **Autonomía:** Cada agente puede ser desarrollado de forma independiente una vez establecidas sus dependencias

### 1.2 Alcance del Sistema

| Capa | Agentes | Tecnología Principal | Puertos |
|------|---------|---------------------|---------|
| Orquestación | 1 (ORCH-001) | Node.js + NestJS | 3000 |
| Integración de Datos | 5 (DINT-001 a DINT-005) | Python + FastAPI | 8001-8005 |
| Procesamiento Científico | 5 (SCIP-001 a SCIP-005) | Python + FastAPI | 8011-8015 |
| Lógica de Negocio | 3 (BUSL-001 a BUSL-003) | Node.js + NestJS | 3012-3014 |
| Infraestructura | 3 (INFR-001 a INFR-003) | Node.js + NestJS | 3015-3017 |

### 1.3 Cronograma General

| Fase | Duración | Agentes Involucrados | Objetivo Principal |
|------|----------|---------------------|-------------------|
| Fase 1: Fundación | Semanas 1-4 | ORCH-001, INFR-003 | Infraestructura base y seguridad |
| Fase 2: Datos | Semanas 5-10 | DINT-001 a DINT-005 | Integración de fuentes externas |
| Fase 3: Ciencia | Semanas 11-16 | SCIP-001 a SCIP-005 | Modelos y cálculos científicos |
| Fase 4: Negocio | Semanas 17-20 | BUSL-001 a BUSL-003 | Lógica de usuario y dashboards |
| Fase 5: Infraestructura | Semanas 21-24 | INFR-001, INFR-002 | Offline-first y notificaciones |
| Fase 6: Integración | Semanas 25-28 | Todos | Pruebas end-to-end |
| Fase 7: Despliegue | Semanas 29-32 | Todos | Producción y monitoreo |

---

## 2. Matriz de Dependencias entre Agentes

### 2.1 Diagrama de Dependencias

```
                    ┌─────────────────┐
                    │   ORCH-001      │
                    │  Orquestador    │
                    └────────┬────────┘
                             │
            ┌────────────────┼────────────────┐
            │                │                │
            ▼                ▼                ▼
    ┌───────────────┐ ┌───────────────┐ ┌───────────────┐
    │   DINT-001    │ │   DINT-002    │ │   DINT-003    │
    │   Clima       │ │   Satélite    │ │   Suelos      │
    └───────┬───────┘ └───────┬───────┘ └───────┬───────┘
            │                │                │
            ▼                ▼                ▼
    ┌───────────────┐ ┌───────────────┐ ┌───────────────┐
    │   SCIP-001    │ │   SCIP-004    │ │   SCIP-002    │
    │   Evapotr.    │ │   Salud       │ │   Erosión     │
    └───────┬───────┘ └───────┬───────┘ └───────┬───────┘
            │                │                │
            └────────────────┼────────────────┘
                             │
                             ▼
                    ┌─────────────────┐
                    │   BUSL-001      │
                    │  Asesoría       │
                    └─────────────────┘
```

### 2.2 Matriz de Dependencias Críticas

| Agente | Requiere De | Proporciona A | Nivel Dependencia |
|--------|-------------|---------------|-------------------|
| ORCH-001 | INFR-003 (auth) | Todos (enrutamiento) | Crítica |
| DINT-001 | ORCH-001 | SCIP-001, SCIP-003 | Alta |
| DINT-002 | ORCH-001 | SCIP-004, SCIP-005 | Alta |
| DINT-003 | ORCH-001 | SCIP-001, SCIP-002 | Alta |
| DINT-004 | ORCH-001 | SCIP-001, SCIP-005 | Alta |
| DINT-005 | ORCH-001 | BUSL-002, BUSL-003 | Media |
| SCIP-001 | DINT-001, DINT-003, DINT-004 | BUSL-001 | Alta |
| SCIP-002 | DINT-003, SCIP-005 | BUSL-002 | Alta |
| SCIP-003 | DINT-001, SCIP-005 | BUSL-002 | Alta |
| SCIP-004 | DINT-002 | BUSL-001, INFR-002 | Alta |
| SCIP-005 | DINT-002, DINT-003, DINT-004 | BUSL-002 | Alta |
| BUSL-001 | SCIP-001, SCIP-002, SCIP-004 | INFR-002 | Media |
| BUSL-002 | SCIP-003, SCIP-005, DINT-005 | - | Media |
| BUSL-003 | DINT-005 | - | Baja |
| INFR-001 | Todos (caché) | Frontend | Media |
| INFR-002 | SCIP-004, BUSL-001 | Usuarios | Media |
| INFR-003 | Todos (auth) | Todos (tokens) | Crítica |

---

## 3. Plan Detallado por Agente

---

### 3.1 AGENTE ORCH-001: Maestro Orquestador

#### Perfil del Agente

| Campo | Valor |
|-------|-------|
| **ID** | ORCH-001 |
| **Nombre** | Master Orchestrator Agent |
| **Capa** | Orquestación |
| **Autonomía** | Alta |
| **Tech Stack** | Node.js + NestJS, Apache Kafka, Redis, PostgreSQL |
| **Puerto** | 3000 |
| **Endpoint Salud** | `/api/v1/health` |

#### Responsabilidades Principales

1. **Clasificación de Intención:** Analizar solicitudes entrantes y determinar qué agente debe procesarlas
2. **Descomposición de Tareas:** Dividir consultas complejas en subtareas paralelas
3. **Enrutamiento Inteligente:** Dirigir tareas a los agentes apropiados via Kafka o REST
4. **Agregación de Respuestas:** Combinar resultados de múltiples agentes en salidas coherentes
5. **Gestión de Sesiones:** Mantener estado de contexto entre interacciones
6. **Circuit Breaker:** Manejar fallos en agentes downstream con degradación elegante
7. **Rate Limiting:** Controlar velocidad de solicitudes por perfil de usuario

#### Desglose de Actividades por Fase

**Fase 1: Fundación (Días 1-7)**

| # | Actividad | Responsable | Entregable | Días |
|---|-----------|-------------|------------|------|
| 1.1 | Inicializar estructura NestJS con módulos organizados | Dev Backend | Proyecto base | 1 |
| 1.2 | Implementar infraestructura Kafka producer/consumer | Dev Backend | Cliente Kafka funcional | 2 |
| 1.3 | Crear servicio de clasificación de intención (reglas + ML fallback) | Dev Backend | Servicio de intención | 1 |
| 1.4 | Construir enrutador de solicitudes con registro de agentes | Dev Backend | Router funcional | 1 |
| 1.5 | Implementar Redis-based session store | Dev Backend | Store de sesiones | 1 |
| 1.6 | Crear endpoints de health check y readiness | Dev Backend | Health endpoints | 0.5 |
| 1.7 | Configurar logging estructurado (Winston + correlation IDs) | Dev Backend | Sistema de logs | 0.5 |

**Fase 2: Lógica Core (Días 8-14)**

| # | Actividad | Responsable | Entregable | Días |
|---|-----------|-------------|------------|------|
| 1.8 | Implementar orquestador Saga con lógica de compensación | Dev Backend | Saga orchestrator | 2 |
| 1.9 | Construir agregador de respuestas con estrategias de resolución | Dev Backend | Response aggregator | 2 |
| 1.10 | Crear wrapper circuit breaker para llamadas a agentes | Dev Backend | Circuit breaker | 1 |
| 1.11 | Implementar middleware de validación de solicitudes (JWT + RBAC) | Dev Backend | Auth middleware | 1 |
| 1.12 | Construir mecanismo de retry con backoff exponencial | Dev Backend | Retry mechanism | 1 |
| 1.13 | Crear servicio de descubrimiento de agentes | Dev Backend | Agent discovery | 1 |

**Fase 3: Integración y Endurecimiento (Días 15-21)**

| # | Actividad | Responsable | Entregable | Días |
|---|-----------|-------------|------------|------|
| 1.14 | Integrar con INFR-003 para flujos de auth | Dev Backend | Auth integration | 1 |
| 1.15 | Construir API de dashboard admin para monitoreo | Dev Backend | Admin dashboard API | 2 |
| 1.16 | Implementar A/B testing router para versiones de agentes | Dev Backend | A/B router | 1 |
| 1.17 | Crear handler para dead letter queue | Dev Backend | DLQ handler | 1 |
| 1.18 | Construir métricas exporter (formato Prometheus) | Dev Backend | Metrics exporter | 1 |
| 1.19 | Testing de rendimiento y optimización | QA | Reporte de rendimiento | 1 |

#### Cronograma de Hitos

| Hito | Día | Entregable | Criterio de Validación |
|------|-----|------------|----------------------|
| M1.1 | 7 | Routing core y Kafka infrastructure operacional | Kafka produce/consume mensajes; Router clasifica 3 intenciones básicas |
| M1.2 | 14 | Saga y agregación de respuestas completos | Saga completa transacción de 3 pasos; Agregador combina 2 respuestas |
| M1.3 | 21 | Orquestador completo con monitoreo y DLQ | End-to-end flow funcional; Métricas en Prometheus; DLQ captura mensajes fallidos |

#### Documentación Técnica Requerida

- **ORCH-DOC-001:** Especificación OpenAPI 3.0 del orquestador
- **ORCH-DOC-002:** Guía de implementación del patrón Saga
- **ORCH-DOC-003:** Protocolo de descubrimiento de agentes
- **ORCH-DOC-004:** Esquemas de mensajes Kafka
- **ORCH-DOC-005:** Procedimientos operativos (Runbook)

#### Runbooks Operativos

**ORCH-RB-001: Recuperación de Fallos de Agentes**

```
1. IDENTIFICACIÓN:
   - El circuit breaker se abre cuando >50% de llamadas fallan en 30s
   - El agente marcado como "UNHEALTHY" en el registry

2. ACCIÓN INMEDIATA:
   - Verificar logs del agente afectado
   - Comprobar conectividad de red
   - Validar que el servicio está corriendo (kubectl get pods)

3. ESCALAMIENTO:
   - Si el agente no responde en 5min, escalar a DevOps
   - Activar fallback a caché si está disponible
   - Notificar a usuarios afectados via INFR-002

4. RECUPERACIÓN:
   - Reiniciar agente si es necesario
   - Verificar que los mensajes en DLQ son procesados
   - Confirmar que el tráfico vuelve a fluir normalmente
```

**ORCH-RB-002: Compensación de Saga**

```
1. DETECCIÓN:
   - Saga falla en paso 3 de 5
   - Timeout en paso 2 (agente no responde)

2. PROCESO DE COMPENSACIÓN:
   - Ejecutar operaciones inversas en orden inverso
   - Paso 3 fallido → No hacer nada (aún no se ejecutó)
   - Paso 2 completado → Ejecutar compensación del paso 2
   - Paso 1 completado → Ejecutar compensación del paso 1

3. REGISTRO:
   - Loggear cada paso de compensación con correlation ID
   - Actualizar estado de Saga en Redis
   - Notificar al usuario del fallo y recuperación

4. PREVENCIÓN:
   - Analizar causa raíz del fallo
   - Actualizar patrones de retry si es necesario
   - Considerar timeouts más largos para agentes lentos
```

#### Criterios de Éxito

| Métrica | Objetivo | Medición |
|---------|----------|----------|
| Precisión de routing | >98% | Tests de clasificación de intención |
| Latencia de agregación | <200ms p95 | Métricas APM |
| Tasa de completitud Saga | >99.5% | Logs de transacciones |
| Tiempo de respuesta circuit breaker | <50ms | Health check logs |
| Uptime | 99.9% | Monitoreo de infraestructura |

---

### 3.2 AGENTE DINT-001: Integración Climática y Meteorológica

#### Perfil del Agente

| Campo | Valor |
|-------|-------|
| **ID** | DINT-001 |
| **Nombre** | Climate & Weather Integration Agent |
| **Capa** | Integración de Datos |
| **Autonomía** | Media |
| **Tech Stack** | Python + FastAPI, Requests, Celery, Redis, PostgreSQL |
| **Puerto** | 8001 |
| **Endpoint Salud** | `/api/v1/health` |

#### Responsabilidades Principales

1. **Obtención de Datos:** Fetch de datos climáticos de NASA POWER, Open-Meteo, INAMEH
2. **Normalización:** Conversión a esquema canónico (estándares WMO)
3. **Caché Inteligente:** Estrategias de TTL basadas en horizonte de pronóstico
4. **Control de Calidad:** Detección y marcado de anomalías
5. **Publicación de Eventos:** Envío de actualizaciones climáticas via Kafka

#### Desglose de Actividades por Fase

**Fase 1: Adaptadores Core (Días 1-8)**

| # | Actividad | Responsable | Entregable | Días |
|---|-----------|-------------|------------|------|
| 2.1 | Configurar proyecto FastAPI con soporte async | Dev Python | Proyecto base | 0.5 |
| 2.2 | Implementar cliente NASA POWER API (endpoint diario) | Dev Python | Adaptador NASA | 2 |
| 2.3 | Implementar adaptador Open-Meteo (pronóstico + histórico) | Dev Python | Adaptador Open-Meteo | 2 |
| 2.4 | Crear cliente INAMEH para estaciones Venezuela | Dev Python | Adaptador INAMEH | 1.5 |
| 2.5 | Construir parser de boletines CIIFEN (extracción PDF/texto) | Dev Python | Parser CIIFEN | 1 |
| 2.6 | Implementar modelo de datos unificado para observaciones climáticas | Dev Python | Data model | 1 |

**Fase 2: Caché y Calidad (Días 9-16)**

| # | Actividad | Responsable | Entregable | Días |
|---|-----------|-------------|------------|------|
| 2.7 | Implementar capa de caché Redis con estrategias TTL | Dev Python | Cache layer | 2 |
| 2.8 | Construir lógica de invalidación de caché | Dev Python | Cache invalidation | 1 |
| 2.9 | Crear pipeline de validación de calidad de datos | Dev Python | Quality pipeline | 2 |
| 2.10 | Implementar detección de anomalías (z-score, IQR) | Dev Python | Anomaly detection | 1.5 |
| 2.11 | Construir rate limiter por fuente API | Dev Python | Rate limiter | 1 |
| 2.12 | Implementar normalización de datos (unidades, zonas horarias) | Dev Python | Normalizer | 1.5 |

**Fase 3: Integración y Optimización (Días 17-21)**

| # | Actividad | Responsable | Entregable | Días |
|---|-----------|-------------|------------|------|
| 2.13 | Integrar con Kafka para publicación de eventos | Dev Python | Kafka integration | 1 |
| 2.14 | Crear API de exportación de datos (CSV, JSON, NetCDF) | Dev Python | Export API | 1.5 |
| 2.15 | Implementar soporte webhooks para actualizaciones | Dev Python | Webhook support | 1 |
| 2.16 | Construir endpoint de métricas Prometheus | Dev Python | Metrics endpoint | 0.5 |
| 2.17 | Testing de rendimiento y optimización de queries | QA | Performance report | 2 |

#### Cronograma de Hitos

| Hito | Día | Entregable | Criterio de Validación |
|------|-----|------------|----------------------|
| M2.1 | 8 | Los 4 adaptadores de API funcionales con datos raw | NASA POWER retorna 10 días de datos; Open-Meteo retorna pronóstico 7 días |
| M2.2 | 16 | Caché, controles de calidad y rate limiting completos | Cache hit ratio >85%; Anomalías detectadas correctamente |
| M2.3 | 21 | Producción-ready con monitoreo y APIs de exportación | Export CSV/JSON funciona; Métricas en Prometheus |

#### Criterios de Éxito

| Métrica | Objetivo | Medición |
|---------|----------|----------|
| Frescura de datos | <1 hora para pronósticos | Timestamp de caché |
| Uptime por API | >99% por fuente | Health check logs |
| Ratio de cache hit | >85% | Métricas Redis |
| Score de calidad | >95% registros válidos | Pipeline de validación |
| Latencia de fetch | <2s p95 | Métricas APM |

---

### 3.3 AGENTE DINT-002: Satélite y Teledetección

#### Perfil del Agente

| Campo | Valor |
|-------|-------|
| **ID** | DINT-002 |
| **Nombre** | Satellite & Remote Sensing Agent |
| **Capa** | Integración de Datos |
| **Autonomía** | Media |
| **Tech Stack** | Python + FastAPI, Rasterio, Xarray, Open Data Cube, eo-learn, GDAL, S3/MinIO |
| **Puerto** | 8002 |

#### Responsabilidades Principales

1. **Descarga de Imágenes:** Sentinel-2 via Copernicus Sentinel Hub, MODIS via NASA Earthdata
2. **Preprocesamiento:** Corrección atmosférica, enmascaramiento de nubes, alineación de bandas
3. **Cálculo de Índices:** NDVI, NDWI, SAVI, EVI desde bandas raw
4. **Almacenamiento:** GeoTIFFs en MinIO con metadatos STAC
5. **Catálogo STAC:** Mantenimiento de catálogo espaciotemporal

#### Desglose de Actividades por Fase

**Fase 1: Pipelines de Descarga (Días 1-10)**

| # | Actividad | Responsable | Entregable | Días |
|---|-----------|-------------|------------|------|
| 3.1 | Configurar proyecto FastAPI con dependencias de teledetección | Dev Python | Proyecto base | 0.5 |
| 3.2 | Implementar cliente Sentinel Hub (OAuth2, OGC WMS/WCS) | Dev Python | Adaptador Sentinel | 3 |
| 3.3 | Implementar cliente NASA Earthdata (MODIS) | Dev Python | Adaptador MODIS | 2 |
| 3.4 | Configurar Open Data Cube para catálogo local | Dev Python | ODC setup | 1.5 |
| 3.5 | Implementar enmascaramiento de nubes (SCL band, FMask) | Dev Python | Cloud masking | 1.5 |
| 3.6 | Crear pipeline de generación de tiles para visualización | Dev Python | Tile generator | 1.5 |

**Fase 2: Preprocesamiento y Almacenamiento (Días 11-18)**

| # | Actividad | Responsable | Entregable | Días |
|---|-----------|-------------|------------|------|
| 3.7 | Implementar corrección atmosférica | Dev Python | Atmospheric correction | 2 |
| 3.8 | Construir generador de composites libres de nubes | Dev Python | Cloud-free composites | 2 |
| 3.9 | Implementar cálculo de índices espectrales (NDVI, NDWI, SAVI) | Dev Python | Spectral indices | 2 |
| 3.10 | Configurar MinIO para almacenamiento de objetos | Dev Python | MinIO setup | 1 |
| 3.11 | Implementar sistema STAC para descubrimiento | Dev Python | STAC catalog | 2 |
| 3.12 | Crear índices espaciales en PostgreSQL | DBA | Spatial indexes | 1 |

**Fase 3: Integración y Monitoreo (Días 19-21)**

| # | Actividad | Responsable | Entregable | Días |
|---|-----------|-------------|------------|------|
| 3.13 | Integrar con Kafka para eventos de disponibilidad | Dev Python | Kafka events | 1 |
| 3.14 | Implementar gestión de cuotas y priorización | Dev Python | Quota manager | 1 |
| 3.15 | Crear endpoints de métricas y monitoreo | Dev Python | Monitoring | 1 |

#### Cronograma de Hitos

| Hito | Día | Entregable | Criterio de Validación |
|------|-----|------------|----------------------|
| M3.1 | 10 | Pipelines Sentinel-2 y MODIS funcionales | Descarga exitosa de 1 escena; Procesamiento de bandas |
| M3.2 | 18 | Preprocesamiento y generación de tiles completo | NDVI calculado correctamente; Tiles renderizados |
| M3.3 | 21 | Producción-ready con ODC y monitoreo | Catálogo STAC funcional; Métricas available |

---

### 3.4 AGENTE DINT-003: Inteligencia de Suelos

#### Perfil del Agente

| Campo | Valor |
|-------|-------|
| **ID** | DINT-003 |
| **Nombre** | Soil Intelligence Agent |
| **Capa** | Integración de Datos |
| **Autonomía** | Media |
| **Tech Stack** | Python + FastAPI, GeoPandas, Rasterio, Requests, PostgreSQL + PostGIS |
| **Puerto** | 8003 |

#### Responsabilidades Principales

1. **Consulta SoilGrids:** Propiedades globales del suelo (pH, carbono orgánico, textura, CEC)
2. **Integración USDA:** Datos oficiales de suelos de EE.UU. (SSURGO y STATSGO2)
3. **Capas FAO:** Integración de capas geoespaciales de la FAO
4. **Clasificación:** Clasificación USDA de suelos y capacidad de uso
5. **Interpolación:** Métodos geoespaciales para datos puntuales

#### Desglose de Actividades

**Fase 1: Fuentes de Datos (Días 1-8)**

| # | Actividad | Responsable | Entregable | Días |
|---|-----------|-------------|------------|------|
| 4.1 | Configurar proyecto FastAPI con GeoPandas | Dev Python | Proyecto base | 0.5 |
| 4.2 | Implementar cliente SoilGrids REST API (ISRIC) | Dev Python | Adaptador SoilGrids | 2.5 |
| 4.3 | Implementar cliente USDA Soil Data Access | Dev Python | Adaptador USDA | 2 |
| 4.4 | Integrar capas FAO Hand-in-Hand | Dev Python | Adaptador FAO | 1.5 |
| 4.5 | Crear esquema PostgreSQL + PostGIS para datos de suelos | DBA | Schema DB | 1.5 |

**Fase 2: Clasificación y Análisis (Días 9-16)**

| # | Actividad | Responsable | Entregable | Días |
|---|-----------|-------------|------------|------|
| 4.6 | Implementar clasificación USDA de suelos | Dev Python | USDA classifier | 2 |
| 4.7 | Construir generador de capacidad de uso (Clase I-VIII) | Dev Python | Capability generator | 2 |
| 4.8 | Implementar interpolación geoespacial (Kriging, IDW) | Dev Python | Spatial interpolation | 2 |
| 4.9 | Crear cálculo de propiedades derivadas (capacidad de agua) | Dev Python | Derived properties | 1.5 |
| 4.10 | Implementar caché por bounding box | Dev Python | Spatial cache | 1 |

**Fase 3: API y Monitoreo (Días 17-21)**

| # | Actividad | Responsable | Entregable | Días |
|---|-----------|-------------|------------|------|
| 4.11 | Crear endpoints REST para consultas de suelos | Dev Python | REST API | 2 |
| 4.12 | Integrar con Kafka para eventos de actualización | Dev Python | Kafka events | 1 |
| 4.13 | Implementar métricas y monitoreo | Dev Python | Monitoring | 1 |
| 4.14 | Optimización de consultas espaciales | DBA | Query optimization | 1 |

#### Cronograma de Hitos

| Hito | Día | Entregable | Criterio de Validación |
|------|-----|------------|----------------------|
| M4.1 | 8 | Las 3 fuentes de datos de suelos integradas | SoilGrids retorna propiedades; USDA retorna clasificación |
| M4.2 | 16 | Clasificación y análisis de capacidad completos | Clasificación USDA válida; Capacidad calculada correctamente |
| M4.3 | 21 | API completa con consultas espaciales y monitoreo | Consultas espaciales <5s; Métricas available |

---

### 3.5 AGENTE DINT-004: Hidrología y Recursos Hídricos

#### Perfil del Agente

| Campo | Valor |
|-------|-------|
| **ID** | DINT-004 |
| **Nombre** | Hydrological & Water Resources Agent |
| **Capa** | Integración de Datos |
| **Autonomía** | Media |
| **Tech Stack** | Python + FastAPI, PySWAT, Requests, Xarray, PostgreSQL + PostGIS |
| **Puerto** | 8004 |

#### Responsabilidades Principales

1. **Datos de Caudal:** Fetch de datos USGS Water Services y redes nacionales
2. **Niveles de Embalses:** Integración con datos de embalses y represas
3. **Balance Hídrico:** Cálculo de componentes del balance (escurrimiento, infiltración, evapotranspiración)
4. **Topología de Cuencas:** Mantenimiento de datos de redes hidrográficas
5. **Modelado SWAT:** Integración con modelos de simulación hidrológica

#### Desglose de Actividades

**Fase 1: Integración de Datos (Días 1-8)**

| # | Actividad | Responsable | Entregable | Días |
|---|-----------|-------------|------------|------|
| 5.1 | Configurar proyecto FastAPI | Dev Python | Proyecto base | 0.5 |
| 5.2 | Implementar cliente USGS NWIS API | Dev Python | Adaptador USGS | 2 |
| 5.3 | Integrar datos de INAMEH (Venezuela) | Dev Python | Adaptador INAMEH | 2 |
| 5.4 | Configurar HydroSHEDS para topología de ríos | Dev Python | HydroSHEDS setup | 1.5 |
| 5.5 | Crear esquema PostgreSQL + PostGIS para datos hidrológicos | DBA | Schema DB | 2 |

**Fase 2: Modelado y Análisis (Días 9-16)**

| # | Actividad | Responsable | Entregable | Días |
|---|-----------|-------------|------------|------|
| 5.6 | Implementar cálculo de balance hídrico | Dev Python | Water balance | 2.5 |
| 5.7 | Integrar PySWAT para modelado de cuencas | Dev Python | SWAT integration | 3 |
| 5.8 | Crear generador de reportes de estado hidrológico | Dev Python | Report generator | 1.5 |
| 5.9 | Implementar series temporales con TimescaleDB | DBA | TimescaleDB setup | 1 |

**Fase 3: API y Optimización (Días 17-21)**

| # | Actividad | Responsable | Entregable | Días |
|---|-----------|-------------|------------|------|
| 5.10 | Crear endpoints REST para datos hidrológicos | Dev Python | REST API | 2 |
| 5.11 | Integrar con Kafka para eventos de estado | Dev Python | Kafka events | 1 |
| 5.12 | Optimización de consultas de series temporales | DBA | Query optimization | 1 |
| 5.13 | Implementar métricas y monitoreo | Dev Python | Monitoring | 1 |

#### Cronograma de Hitos

| Hito | Día | Entregable | Criterio de Validación |
|------|-----|------------|----------------------|
| M5.1 | 8 | Integración USGS y catálogo de estaciones | Datos de caudal en tiempo real disponibles |
| M5.2 | 16 | Integración SWAT y balance hídrico completo | Simulación SWAT ejecuta exitosamente |
| M5.3 | 21 | API hidrológica completa con modelado | API responde <2s; Modelos corren correctamente |

---

### 3.6 AGENTE DINT-005: Estadísticas Agrícolas

#### Perfil del Agente

| Campo | Valor |
|-------|-------|
| **ID** | DINT-005 |
| **Nombre** | Agricultural Statistics Agent |
| **Capa** | Integración de Datos |
| **Autonomía** | Media |
| **Tech Stack** | Python + FastAPI, Pandas, Requests, PostgreSQL |
| **Puerto** | 8005 |

#### Responsabilidades Principales

1. **FAOSTAT:** Estadísticas globales de producción agrícola
2. **USDA NASS:** Datos oficiales de EE.UU.
3. **FAO GIEWS:** Información de seguridad alimentaria
4. **Agregación:** Cálculos estadísticos regionales y nacionales
5. **Precios:** Datos de commodities y precios agrícolas

#### Desglose de Actividades

| # | Actividad | Fase | Días |
|---|-----------|------|------|
| 6.1 | Configurar proyecto FastAPI con Pandas | 1 | 0.5 |
| 6.2 | Implementar cliente FAOSTAT API | 1 | 2 |
| 6.3 | Implementar cliente USDA NASS Quick Stats | 1 | 2 |
| 6.4 | Integrar FAO GIEWS Country Briefs | 1 | 1.5 |
| 6.5 | Crear esquema PostgreSQL para estadísticas | 1 | 1 |
| 6.6 | Implementar agregación y tendencias estadísticas | 2 | 3 |
| 6.7 | Construir calculadora de índices de productividad | 2 | 2 |
| 6.8 | Implementar caché diario para estadísticas | 2 | 1 |
| 6.9 | Crear endpoints REST para consultas | 3 | 2 |
| 6.10 | Integrar con Kafka para eventos de actualización | 3 | 1 |
| 6.11 | Implementar exportación CSV/Excel | 3 | 2 |

#### Cronograma de Hitos

| Hito | Día | Entregable | Criterio de Validación |
|------|-----|------------|----------------------|
| M6.1 | 7 | FAOSTAT y NASS funcionales | Datos de >100 países disponibles |
| M6.2 | 14 | Análisis de tendencias completo | Tendencias calculadas correctamente |
| M6.3 | 21 | API de estadísticas con exportación | Export CSV/Excel funciona |

---

### 3.7 AGENTE SCIP-001: Motor de Evapotranspiración y Riego

#### Perfil del Agente

| Campo | Valor |
|-------|-------|
| **ID** | SCIP-001 |
| **Nombre** | Evapotranspiration & Irrigation Engine Agent |
| **Capa** | Procesamiento Científico |
| **Autonomía** | Alta |
| **Tech Stack** | Python + FastAPI, NumPy, SciPy, Pandas, Celery |
| **Puerto** | 8011 |

#### Responsabilidades Principales

1. **ET0 FAO-56:** Cálculo de evapotranspiración de referencia Penman-Monteith
2. **ETc:** Evapotranspiración de cultivo con coeficientes dual (Kcb x Ke)
3. **Balance Hídrico:** Modelo de balance de agua en zona radical
4. **Programación de Riego:** Recomendaciones de timing, profundidad, frecuencia
5. **Eficiencia:** Métricas de productividad del agua

#### Desglose de Actividades por Fase

**Fase 1: Cálculos Core (Días 1-10)**

| # | Actividad | Responsable | Entregable | Días |
|---|-----------|-------------|------------|------|
| 7.1 | Configurar proyecto FastAPI con dependencias científicas | Dev Python | Proyecto base | 0.5 |
| 7.2 | Implementar ecuación FAO-56 Penman-Monteith ET0 | Dev Python | ET0 calculator | 3 |
| 7.3 | Construir módulo de estimación de radiación solar | Dev Python | Radiation module | 1.5 |
| 7.4 | Implementar ajuste de velocidad del viento (2m) | Dev Python | Wind adjustment | 0.5 |
| 7.5 | Crear cálculos de déficit de presión de vapor | Dev Python | VPD calculations | 1 |
| 7.6 | Construir base de datos de coeficientes de cultivo (Kc) | Dev Python | Kc database | 1.5 |
| 7.7 | Implementar cálculo ETc (ET0 x Kc) | Dev Python | ETc calculator | 1 |
| 7.8 | Crear opción dual Kc (basal + evaporación del suelo) | Dev Python | Dual Kc | 1 |

**Fase 2: Lógica de Riego (Días 11-18)**

| # | Actividad | Responsable | Entregable | Días |
|---|-----------|-------------|------------|------|
| 7.9 | Implementar modelo de balance hídrico (depleción zona radical) | Dev Python | Water balance model | 2 |
| 7.10 | Construir algoritmo de programación de riego | Dev Python | Irrigation scheduler | 2 |
| 7.11 | Crear cálculo de lluvia efectiva (método USDA-SCS) | Dev Python | Effective rainfall | 1 |
| 7.12 | Implementar requerimiento neto/bruto de riego | Dev Python | Irrigation requirement | 1.5 |
| 7.13 | Construir base de datos de métodos de riego | Dev Python | Method database | 1 |
| 7.14 | Crear calculadora de eficiencia de uso del agua (WUE) | Dev Python | WUE calculator | 1 |
| 7.15 | Implementar ajuste basado en pronósticos | Dev Python | Forecast adjustment | 1 |

**Fase 3: API e Integración (Días 19-21)**

| # | Actividad | Responsable | Entregable | Días |
|---|-----------|-------------|------------|------|
| 7.16 | Crear REST API para consultas ET y riego | Dev Python | REST API | 1.5 |
| 7.17 | Implementar endpoint de cálculo batch (múltiples parcelas) | Dev Python | Batch endpoint | 1 |
| 7.18 | Crear generador de reportes de riego | Dev Python | Report generator | 0.5 |

#### Cronograma de Hitos

| Hito | Día | Entregable | Criterio de Validación |
|------|-----|------------|----------------------|
| M7.1 | 10 | ET0 FAO-56 validado | ET0 calculado coincide con valores de referencia ±0.5 mm/día |
| M7.2 | 18 | Motor de programación de riego completo | Programación genera recomendaciones válidas |
| M7.3 | 21 | API completa con procesamiento batch | Batch procesa 100 parcelas <5min |

---

### 3.8 AGENTE SCIP-002: Erosión de Suelos y Conservación

#### Perfil del Agente

| Campo | Valor |
|-------|-------|
| **ID** | SCIP-002 |
| **Nombre** | Soil Erosion & Conservation Agent |
| **Capa** | Procesamiento Científico |
| **Autonomía** | Alta |
| **Tech Stack** | Python + FastAPI, GeoPandas, Rasterio, NumPy, SAGA GIS |
| **Puerto** | 8012 |

#### Responsabilidades Principales

1. **RUSLE:** Implementación completa de la ecuación universal revisada
2. **Factores R, K, LS, C, P:** Cálculo de cada factor individual
3. **Mapas de Riesgo:** Generación de mapas de erosión a escala de parcela y cuenca
4. **Conservación:** Diseño óptimo de prácticas conservacionistas
5. **Escenarios:** Modelado de reducción de erosión bajo diferentes intervenciones

#### Desglose de Actividades

| # | Actividad | Fase | Días |
|---|-----------|------|------|
| 8.1 | Configurar proyecto FastAPI con GeoPandas/Rasterio | 1 | 0.5 |
| 8.2 | Implementar factor R (erosividad de lluvia) | 1 | 2 |
| 8.3 | Implementar factor K (erodabilidad del suelo) | 1 | 2 |
| 8.4 | Implementar factor LS (longitud-pendiente desde DEM) | 1 | 2.5 |
| 8.5 | Implementar factor C (cobertura y manejo) | 1 | 1.5 |
| 8.6 | Implementar factor P (prácticas de soporte) | 1 | 1 |
| 8.7 | Crear calculadora RUSLE completa | 2 | 1.5 |
| 8.8 | Implementar generador de mapas de riesgo | 2 | 2.5 |
| 8.9 | Construir optimizador de prácticas conservacionistas | 2 | 2.5 |
| 8.10 | Implementar modelado de escenarios | 2 | 2 |
| 8.11 | Crear endpoints REST para análisis de erosión | 3 | 2 |
| 8.12 | Integrar con Kafka para eventos de riesgo | 3 | 1 |
| 8.13 | Almacenamiento PostGIS y MinIO para rasters | 3 | 1 |

#### Cronograma de Hitos

| Hito | Día | Entregable | Criterio de Validación |
|------|-----|------------|----------------------|
| M8.1 | 10 | Todos los factores RUSLE implementados y validados | Cálculos ±10% vs valores medidos |
| M8.2 | 18 | Análisis espacial y mapeo de riesgo completo | Mapas generados a resolución 30m |
| M8.3 | 21 | API completa con recomendaciones de conservación | Todas las prácticas USDA disponibles |

---

### 3.9 AGENTE SCIP-003: Pronósticos Climáticos y Escenarios

#### Perfil del Agente

| Campo | Valor |
|-------|-------|
| **ID** | SCIP-003 |
| **Nombre** | Climate Forecasting & Scenario Agent |
| **Capa** | Procesamiento Científico |
| **Autonomía** | Alta |
| **Tech Stack** | Python + FastAPI, Xarray, NumPy, SciPy, Dask, Celery |
| **Puerto** | 8013 |

#### Responsabilidades Principales

1. **NWP:** Integración de datos ECMWF/GFS para pronósticos numéricos
2. **Corto Plazo:** Pronósticos 1-7 días
3. **Mediano Plazo:** Pronósticos 8-14 días
4. **CMIP6:** Downscaling de proyecciones climáticas
5. **Estacional:** Perspectivas climáticas estacionales
6. **Índices:** SPI, SPEI, grados-día de crecimiento
7. **Escenarios:** Análisis SSP1-2.6, SSP2-4.5, SSP5-8.5

#### Desglose de Actividades

| # | Actividad | Fase | Días |
|---|-----------|------|------|
| 9.1 | Configurar proyecto FastAPI con Xarray/Dask | 1 | 0.5 |
| 9.2 | Integrar datos NWP (ECMWF/GFS) | 1 | 3 |
| 9.3 | Implementar pronósticos corto plazo (1-7 días) | 1 | 2 |
| 9.4 | Implementar pronósticos mediano plazo (8-14 días) | 1 | 1.5 |
| 9.5 | Configurar procesamiento CMIP6 con Dask | 2 | 2 |
| 9.6 | Implementar downscaling estadístico | 2 | 3 |
| 9.7 | Crear pronósticos estacionales por ensemble | 2 | 2 |
| 9.8 | Implementar cálculo de índices agroclimáticos | 2 | 2 |
| 9.9 | Construir generador de escenarios de cambio climático | 2 | 2 |
| 9.10 | Crear endpoints REST para pronósticos | 3 | 2 |
| 9.11 | Integrar con Kafka para eventos de pronóstico | 3 | 1 |
| 9.12 | Almacenamiento MinIO para archivos NetCDF | 3 | 1 |

#### Cronograma de Hitos

| Hito | Día | Entregable | Criterio de Validación |
|------|-----|------------|----------------------|
| M9.1 | 10 | Integración NWP y pronósticos corto plazo | RMSE <2°C en día 3 |
| M9.2 | 18 | Downscaling CMIP6 y pronósticos estacionales | ROC >0.6 en habilidad de pronóstico |
| M9.3 | 21 | Análisis completo de escenarios e índices | Resolución de downscaling 10km |

---

### 3.10 AGENTE SCIP-004: Monitoreo de Salud de Cultivos

#### Perfil del Agente

| Campo | Valor |
|-------|-------|
| **ID** | SCIP-004 |
| **Nombre** | Crop Health Monitoring Agent |
| **Capa** | Procesamiento Científico |
| **Autonomía** | Alta |
| **Tech Stack** | Python + FastAPI, Rasterio, NumPy, SciPy, scikit-learn, TensorFlow/PyTorch |
| **Puerto** | 8014 |

#### Responsabilidades Principales

1. **NDVI/NDWI:** Cálculo desde imágenes Sentinel-2
2. **Perfiles Temporales:** Análisis de salud a lo largo del tiempo
3. **Detección de Estrés:** Anomalías en desarrollo de vegetación
4. **LAI:** Estimación de Índice de Área Foliar
5. **fAPAR:** Fracción de radiación fotosintéticamente activa absorbida
6. **Fenología:** Seguimiento de estadios fenológicos
7. **Riesgo:** Identificación de zonas de riesgo de plagas/enfermedades

#### Desglose de Actividades

| # | Actividad | Fase | Días |
|---|-----------|------|------|
| 10.1 | Configurar proyecto FastAPI con ML libraries | 1 | 0.5 |
| 10.2 | Implementar cálculo NDVI desde Sentinel-2 | 1 | 2 |
| 10.3 | Implementar cálculo NDWI para estrés hídrico | 1 | 1.5 |
| 10.4 | Implementar otros índices (SAVI, EVI, NDRE) | 1 | 1.5 |
| 10.5 | Crear perfiles temporales de vegetación | 2 | 2.5 |
| 10.6 | Implementar detección de anomalías (clustering) | 2 | 2.5 |
| 10.7 | Estimación LAI desde índices espectrales | 2 | 2 |
| 10.8 | Implementar detección fenológica (doble logística) | 2 | 2 |
| 10.9 | Construir modelos de estrés (scikit-learn) | 2 | 2 |
| 10.10 | Crear endpoints REST para monitoreo | 3 | 1.5 |
| 10.11 | Integrar con Kafka para alertas de estrés | 3 | 1 |
| 10.12 | Almacenamiento TimescaleDB para perfiles NDVI | 3 | 1 |

#### Cronograma de Hitos

| Hito | Día | Entregable | Criterio de Validación |
|------|-----|------------|----------------------|
| M10.1 | 10 | Pipeline NDVI/NDWI funcional | NDVI calculado ±0.05 vs realidad |
| M10.2 | 18 | Sistema de detección de estrés y alertas | Detección de estrés >80% precisión |
| M10.3 | 21 | API completa con modelos ML | Latencia de alerta <24h desde adquisición |

---

### 3.11 AGENTE SCIP-005: Planificación Territorial

#### Perfil del Agente

| Campo | Valor |
|-------|-------|
| **ID** | SCIP-005 |
| **Nombre** | Territorial Planning Agent |
| **Capa** | Procesamiento Científico |
| **Autonomía** | Alta |
| **Tech Stack** | Python + FastAPI, GeoPandas, Rasterio, Xarray, PostgreSQL + PostGIS |
| **Puerto** | 8015 |

#### Responsabilidades Principales

1. **Zonificación de Inundaciones:** Mapas de riesgo desde LIDAR y lluvia
2. **Caudales Futuros:** Modelado hidrológico bajo escenarios climáticos
3. **Cambio de Uso:** Análisis de patrones de cambio temporal
4. **Nichos Agroclimáticos:** Identificación de zonas viables para nuevos cultivos
5. **Vulnerabilidad:** Índices de vulnerabilidad ambiental
6. **MCE:** Análisis multicriterio para zonificación

#### Desglose de Actividades

| # | Actividad | Fase | Días |
|---|-----------|------|------|
| 11.1 | Configurar proyecto FastAPI con GeoPandas | 1 | 0.5 |
| 11.2 | Implementar zonificación de inundaciones | 1 | 3 |
| 11.3 | Integrar datos LIDAR/SRTM | 1 | 2 |
| 11.4 | Implementar modelado de caudales futuros | 1 | 2 |
| 11.5 | Análisis de cambio de uso de suelo | 2 | 2.5 |
| 11.6 | Identificación de nichos agroclimáticos | 2 | 2.5 |
| 11.7 | Cálculo de índices de vulnerabilidad | 2 | 2 |
| 11.8 | Implementar análisis multicriterio (MCE) | 2 | 2.5 |
| 11.9 | Crear endpoints REST para planificación | 3 | 2 |
| 11.10 | Integrar con Kafka para eventos de planificación | 3 | 1 |
| 11.11 | Almacenamiento PostGIS y MinIO | 3 | 1 |

#### Cronograma de Hitos

| Hito | Día | Entregable | Criterio de Validación |
|------|-----|------------|----------------------|
| M11.1 | 10 | Zonificación de inundaciones y modelado hidrológico | Precisión >85% vs eventos históricos |
| M11.2 | 18 | Cambio de uso y proyecciones climáticas | Tiempo de procesamiento <10min por cuenca |
| M11.3 | 21 | API completa de planificación territorial | Resolución espacial 30m |

---

### 3.12 AGENTE BUSL-001: Asesoría al Agricultor

#### Perfil del Agente

| Campo | Valor |
|-------|-------|
| **ID** | BUSL-001 |
| **Nombre** | Farmer Advisory Agent |
| **Capa** | Lógica de Negocio |
| **Autonomía** | Media |
| **Tech Stack** | Node.js + NestJS, PostgreSQL, PDF generation (Puppeteer) |
| **Puerto** | 3012 |

#### Responsabilidades Principales

1. **Contexto de Usuario:** Gestión de perfiles y preferencias de agricultores
2. **Parcelas:** Registro y geofencing de parcelas
3. **Personalización:** Recomendaciones adaptadas al contexto
4. **Reportes:** Generación de reportes PDF
5. **Compilación:** Coordinación de asesorías multi-fuente
6. **Feedback:** Seguimiento de satisfacción
7. **Multi-idioma:** Soporte ES, EN, PT
8. **Suscripciones:** Gestión de niveles y acceso

#### Desglose de Actividades por Fase

**Fase 1 (Días 1-7):** Contexto de usuario, gestión de parcelas, asesoría básica
**Fase 2 (Días 8-14):** Personalización, generación de reportes, feedback
**Fase 3 (Días 15-21):** Multi-idioma, gestión de suscripciones, integración

#### Cronograma de Hitos

| Hito | Día | Entregable | Criterio de Validación |
|------|-----|------------|----------------------|
| M12.1 | 7 | Gestión de usuarios y parcelas funcional | CRUD completo de parcelas con geometría |
| M12.2 | 14 | Asesoría personalizada y reportes PDF | PDF generado correctamente |
| M12.3 | 21 | API completa con i18n | Soporte multi-idioma funcional |

---

### 3.13 AGENTE BUSL-002: Inteligencia Gubernamental

#### Perfil del Agente

| Campo | Valor |
|-------|-------|
| **ID** | BUSL-002 |
| **Nombre** | Government Intelligence Agent |
| **Capa** | Lógica de Negocio |
| **Autonomía** | Media |
| **Tech Stack** | Node.js + NestJS, PostgreSQL, Apache Superset integration |
| **Puerto** | 3013 |

#### Responsabilidades Principales

1. **Dashboards:** Agregación de datos para paneles gubernamentales
2. **Modelado de Políticas:** Soporte para escenarios de política
3. **Exportación:** Datos masivos (CSV, Shapefile, GeoJSON)
4. **Análisis Regional:** Múltiples parcelas y escalas
5. **Reportes Estadísticos:** Generación para planificación
6. **Alerta Temprana:** Coordinación de sistemas de alerta
7. **Roles Institucionales:** Gestión de permisos
8. **API Terceros:** Integraciones externas

#### Cronograma de Hitos

| Hito | Día | Entregable | Criterio de Validación |
|------|-----|------------|----------------------|
| M13.1 | 7 | Agregación de dashboards y analytics básico | Dashboard carga <3s |
| M13.2 | 14 | Modelado de políticas y exportación masiva | Export 10k registros <30s |
| M13.3 | 21 | API completa de inteligencia gubernamental | Soporta >100 usuarios concurrentes |

---

### 3.14 AGENTE BUSL-003: Conocimiento y Capacitación

#### Perfil del Agente

| Campo | Valor |
|-------|-------|
| **ID** | BUSL-003 |
| **Nombre** | Knowledge & Training Agent |
| **Capa** | Lógica de Negocio |
| **Autonomía** | Baja |
| **Tech Stack** | Node.js + NestJS, PostgreSQL, CDN para media |
| **Puerto** | 3014 |

#### Responsabilidades Principales

1. **Gestión de Contenido:** Artículos, videos, cursos
2. **Buenas Prácticas:** Curaduría por cultivo y región
3. **Capacitación Localizada:** Materiales en idioma local
4. **Multimedia:** Soporte para video, imágenes, PDFs
5. **Progreso:** Seguimiento de aprendizaje
6. **Búsqueda:** Descubrimiento de contenido
7. **Extensión:** Integración con servicios de extensión
8. **Versionado:** Control de versiones y moderación

#### Cronograma de Hitos

| Hito | Día | Entregable | Criterio de Validación |
|------|-----|------------|----------------------|
| M14.1 | 7 | Sistema de gestión de contenido | CRUD de contenido funcional |
| M14.2 | 14 | Búsqueda, localización y seguimiento | Búsqueda <500ms |
| M14.3 | 21 | Base de conocimiento completa con multimedia | >500 artículos disponibles |

---

### 3.15 AGENTE INFR-001: Sincronización Offline y Caché

#### Perfil del Agente

| Campo | Valor |
|-------|-------|
| **ID** | INFR-001 |
| **Nombre** | Offline Sync & Cache Agent |
| **Capa** | Infraestructura |
| **Autonomía** | Alta |
| **Tech Stack** | Node.js + NestJS, IndexedDB/Realm, Service Workers |
| **Puerto** | 3015 |

#### Responsabilidades Principales

1. **Caché del Cliente:** IndexedDB para datos offline
2. **Colas de Sincronización:** Gestión de sync pendientes
3. **Resolución de Conflictos:** Last-write-wins / merge manual
4. **Tiles de Mapa:** Caché de teselas para offline
5. **Background Sync:** Sincronización al recuperar conectividad
6. **Gestión de Caché:** Políticas de evicción
7. **Estado de Sync:** Indicadores visuales
8. **Archivos Grandes:** Descargas para uso offline

#### Cronograma de Hitos

| Hito | Día | Entregable | Criterio de Validación |
|------|-----|------------|----------------------|
| M15.1 | 7 | Caché básico y almacenamiento offline | IndexedDB almacena datos correctamente |
| M15.2 | 14 | Cola de sincronización y resolución de conflictos | Tasa de conflictos <5% |
| M15.3 | 21 | Soporte offline completo con caché de tiles | Mapas disponibles offline |

---

### 3.16 AGENTE INFR-002: Alertas y Notificaciones

#### Perfil del Agente

| Campo | Valor |
|-------|-------|
| **ID** | INFR-002 |
| **Nombre** | Alert & Notification Agent |
| **Capa** | Infraestructura |
| **Autonomía** | Alta |
| **Tech Stack** | Node.js + NestJS, FCM/APNs, WebSockets, PostgreSQL |
| **Puerto** | 3016 |

#### Responsabilidades Principales

1. **Push Notifications:** FCM (Android) y APNs (iOS)
2. **In-App Alerts:** WebSockets en tiempo real
3. **Escalación:** Reglas de escalamiento y throttling
4. **Tracking:** Estado de entrega y engagement
5. **Templates:** Plantillas y localización
6. **Preferencias:** Configuración de notificaciones por usuario
7. **Historial:** Auditoría de notificaciones
8. **SMS:** Gateway para alertas críticas

#### Cronograma de Hitos

| Hito | Día | Entregable | Criterio de Validación |
|------|-----|------------|----------------------|
| M16.1 | 7 | Push notifications funcionales | FCM/APNs entregan mensajes |
| M16.2 | 14 | Reglas de escalación e in-app alerts | WebSockets funcionan |
| M16.3 | 21 | Sistema completo con analytics | Tasa de entrega >99% |

---

### 3.17 AGENTE INFR-003: Seguridad y Cumplimiento

#### Perfil del Agente

| Campo | Valor |
|-------|-------|
| **ID** | INFR-003 |
| **Nombre** | Security & Compliance Agent |
| **Capa** | Infraestructura |
| **Autonomía** | Alta |
| **Tech Stack** | Node.js + NestJS, Keycloak/Auth0, Vault, PostgreSQL |
| **Puerto** | 3017 |

#### Responsabilidades Principales

1. **OAuth2/OIDC:** Flujos de autenticación
2. **RBAC:** Control de acceso basado en roles
3. **Cifrado:** Datos en reposo y en tránsito
4. **Auditoría:** Logs completos de operaciones
5. **GDPR/PDPL:** Cumplimiento de regulaciones
6. **API Keys:** Ciclo de vida de claves
7. **Rate Limiting:** Por cliente
8. **Anonimización:** Derecho a eliminación

#### Cronograma de Hitos

| Hito | Día | Entregable | Criterio de Validación |
|------|-----|------------|----------------------|
| M17.1 | 7 | OAuth2/OIDC y RBAC básico | Autenticación funcional |
| M17.2 | 14 | Auditoría y cifrado | 100% de operaciones auditadas |
| M17.3 | 21 | Cumplimiento completo GDPR/PDPL | 0 incidentes críticos de seguridad |

---

## 4. Cronograma Maestro de Ejecución

### 4.1 Diagrama de Gantt Simplificado

```
Semana:  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24
         ┌──────────────────────────────────────────────────────────────────────────┐
ORCH-001 ████████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░
INFR-003 ████████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░
         ┌──────────────────────────────────────────────────────────────────────────┐
DINT-001 ░░░░░░░░░░░░░░░░████████████████████████████████░░░░░░░░░░░░░░░░░░░░░░░░
DINT-002 ░░░░░░░░░░░░░░░░████████████████████████████████░░░░░░░░░░░░░░░░░░░░░░░░
DINT-003 ░░░░░░░░░░░░░░░░████████████████████████████████░░░░░░░░░░░░░░░░░░░░░░░░
DINT-004 ░░░░░░░░░░░░░░░░████████████████████████████████░░░░░░░░░░░░░░░░░░░░░░░░
DINT-005 ░░░░░░░░░░░░░░░░████████████████████████████████░░░░░░░░░░░░░░░░░░░░░░░░
         ┌──────────────────────────────────────────────────────────────────────────┐
SCIP-001 ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░████████████████████████░░░░░░░░░░░░
SCIP-002 ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░████████████████████████░░░░░░░░░░░░
SCIP-003 ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░████████████████████████░░░░░░░░░░░░
SCIP-004 ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░████████████████████████░░░░░░░░░░░░
SCIP-005 ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░████████████████████████░░░░░░░░░░░░
         ┌──────────────────────────────────────────────────────────────────────────┐
BUSL-001 ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░████████████████░░░░
BUSL-002 ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░████████████████░░░░
BUSL-003 ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░████████████████░░░░
         ┌──────────────────────────────────────────────────────────────────────────┐
INFR-001 ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░████████████
INFR-002 ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░████████████
         ┌──────────────────────────────────────────────────────────────────────────┐
INTEGRACIÓN ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░████
DESPLIEGUE   ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░███
```

### 4.2 Detalle por Semanas

| Semana | Agentes Activos | Objetivo Principal | Entregables Clave |
|--------|-----------------|-------------------|-------------------|
| 1-2 | ORCH-001, INFR-003 | Infraestructura base | Kafka, Redis, Auth setup |
| 3-4 | ORCH-001, INFR-003 | Orquestación core | Routing, Saga, OAuth2 |
| 5-6 | DINT-001, DINT-002, DINT-003 | Integración climática/satélital | Adaptadores NASA, Sentinel |
| 7-8 | DINT-004, DINT-005 | Hidrología y estadísticas | USGS, FAOSTAT integration |
| 9-10 | Todos DINT | Caché y calidad | Cache layer, quality pipeline |
| 11-12 | SCIP-001, SCIP-002 | Evapotranspiración y erosión | FAO-56, RUSLE models |
| 13-14 | SCIP-003, SCIP-004 | Pronósticos y monitoreo | NWP, NDVI pipeline |
| 15-16 | SCIP-005, todos SCIP | Planificación y validación | Territorial planning API |
| 17-18 | BUSL-001, BUSL-002 | Asesoría e inteligencia | Advisory, dashboard APIs |
| 19-20 | BUSL-003, todos BUSL | Conocimiento y testing | Knowledge base, integration |
| 21-22 | INFR-001, INFR-002 | Offline y notificaciones | Sync, push notifications |
| 23-24 | Todos | Integración final | E2E testing, hardening |

---

## 5. Estándares de Documentación Técnica

### 5.1 Estructura de Documentación por Agente

Cada agente debe generar la siguiente documentación:

```
docs/
├── {AGENT-ID}/
│   ├── README.md                    # Visión general del agente
│   ├── API.md                       # Especificación OpenAPI 3.0
│   ├── ARCHITECTURE.md              # Arquitectura interna
│   ├── KAFKA-SPEC.md                # Esquemas de mensajes
│   ├── DATABASE.md                  # Esquema de base de datos
│   ├── RUNBOOK.md                   # Procedimientos operativos
│   ├── DEPENDENCIES.md              # Dependencias y contratos
│   ├── TESTING.md                   # Estrategia de pruebas
│   ├── SECURITY.md                  # Consideraciones de seguridad
│   └── CHANGELOG.md                 # Historial de cambios
```

### 5.2 Plantilla para README.md del Agente

```markdown
# {Agent Name} - {Agent ID}

## Visión General
Descripción breve del propósito del agente.

## Responsabilidades
- Lista de responsabilidades principales

## Arquitectura
Diagrama de componentes internos

## API Endpoints
Lista de endpoints disponibles

## Kafka Topics
Topics que produce y consume

## Dependencias
- Agentes de los que depende
- Agentes que dependen de él
- APIs externas

## Configuración
Variables de entorno y configuración

## Despliegue
Instrucciones de despliegue

## Monitoreo
Métricas y alertas

## Troubleshooting
Solución de problemas comunes
```

### 5.3 Plantilla para Especificación de API

```yaml
openapi: 3.0.0
info:
  title: {Agent Name} API
  version: 1.0.0
  description: API specification for {Agent ID}

paths:
  /api/v1/{resource}:
    get:
      summary: Get {resource}
      tags: [{Agent}]
      responses:
        '200':
          description: Success
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/{Resource}'
        '400':
          description: Bad request
        '401':
          description: Unauthorized
        '500':
          description: Internal server error
```

### 5.4 Plantilla para Esquemas Kafka

```json
{
  "topic": "{domain}.{agent}.{event-type}",
  "schema": {
    "type": "record",
    "name": "{EventName}",
    "fields": [
      {"name": "event_id", "type": "string"},
      {"name": "timestamp", "type": "long"},
      {"name": "source_agent", "type": "string"},
      {"name": "payload", "type": "bytes"}
    ]
  }
}
```

---

## 6. Protocolos de Comunicación entre Agentes

### 6.1 Convención de Nombres de Topics Kafka

```
{domain}.{layer}.{agent-id}.{event-type}
```

**Dominios:**
- `data`: Datos de integración
- `science`: Procesamiento científico
- `business`: Lógica de negocio
- `infra`: Infraestructura

**Ejemplos:**
- `data.weather.DINT-001.updated`
- `science.et.SCAP-001.computed`
- `business.advisory.BUSL-001.generated`
- `infra.alert.INFR-002.sent`

### 6.2 Formato de Mensaje Estándar

```json
{
  "message_id": "uuid-v4",
  "correlation_id": "uuid-v4",
  "timestamp": "2026-08-30T12:00:00Z",
  "source_agent": "DINT-001",
  "target_agent": "SCIP-001",
  "event_type": "data.updated",
  "payload": {
    "data_type": "weather.forecast",
    "location": {
      "lat": 10.5,
      "lon": -66.9
    },
    "time_range": {
      "start": "2026-08-30",
      "end": "2026-09-06"
    },
    "data": {}
  },
  "metadata": {
    "version": "1.0",
    "priority": "normal",
    "ttl": 3600
  }
}
```

### 6.3 Contratos de Comunicación REST

Todos los agentes deben exponer:

1. **Health Check:** `GET /api/v1/health`
2. **Ready Check:** `GET /api/v1/ready`
3. **Metrics:** `GET /api/v1/metrics`
4. **API Docs:** `GET /api/v1/docs`

### 6.4 Autenticación entre Agentes

- **Service-to-Service:** JWT con claims de agente
- **Headers Requeridos:**
  - `X-Agent-ID`: Identificador del agente origen
  - `X-Correlation-ID`: ID de correlación para tracing
  - `Authorization`: Bearer token JWT

---

## 7. Protocolos de Mano de Obra entre Agentes

### 7.1 Flujo de Handoff Estándar

```
1. Agente ORIGEN prepara datos
2. Agente ORIGEN publica evento en Kafka
3. Agente DESTINO recibe evento
4. Agente DESTINO valida datos de entrada
5. Agente DESTINO procesa datos
6. Agente DESTINO publica resultado
7. Agente ORIGEN (o siguiente) consume resultado
```

### 7.2 Patrones de Handoff

#### Patrón 1: Request-Response Síncrono
```
ORCH-001 → REST → DINT-001 → REST → ORCH-001
```
**Uso:** Consultas que requieren respuesta inmediata

#### Patrón 2: Request-Response Asíncrono
```
ORCH-001 → Kafka → SCIP-001 → Kafka → ORCH-001
```
**Uso:** Procesamiento pesado que toma tiempo

#### Patrón 3: Publish-Subscribe
```
DINT-001 → Kafka → [SCIP-001, SCIP-003, SCIP-004]
```
**Uso:** Datos que múltiples agentes necesitan

#### Patrón 4: Saga Distribuido
```
ORCH-001 → DINT-001 → SCIP-001 → BUSL-001
    ↑                                      ↓
    ←──────── Compensación ←───────────────
```
**Uso:** Transacciones que requieren consistencia

### 7.3 Manejo de Errores en Handoffs

| Tipo de Error | Acción | Max Retry | Timeout |
|---------------|--------|-----------|---------|
| Timeout | Retry con backoff | 3 | 30s |
| Validación | Rechazar mensaje | 0 | N/A |
| Procesamiento | Dead Letter Queue | 3 | 60s |
| Indisponibilidad | Circuit Breaker | N/A | 5min |

---

## 8. Monitoreo y Observabilidad

### 8.1 Métricas por Agente

Cada agente debe exponer:

| Métrica | Tipo | Descripción |
|---------|------|-------------|
| `agent_requests_total` | Counter | Total de solicitudes recibidas |
| `agent_requests_duration_seconds` | Histogram | Duración de solicitudes |
| `agent_errors_total` | Counter | Total de errores |
| `agent_kafka_messages_produced` | Counter | Mensajes Kafka producidos |
| `agent_kafka_messages_consumed` | Counter | Mensajes Kafka consumidos |
| `agent_cache_hits` | Counter | Aciertos de caché |
| `agent_cache_misses` | Counter | Fallos de caché |
| `agent_external_api_calls` | Counter | Llamadas a APIs externas |
| `agent_external_api_duration` | Histogram | Duración de llamadas externas |

### 8.2 Dashboards Grafana

**Dashboard General:**
- Estado de todos los agentes (UP/DOWN)
- Tasa de error global
- Latencia promedio por agente
- Uso de recursos (CPU, RAM)

**Dashboard por Agente:**
- Métricas específicas del dominio
- Logs recientes
- Errores y excepciones
- Tendencias temporales

### 8.3 Alertas Prometheus

| Alerta | Condición | Severidad | Acción |
|--------|-----------|-----------|--------|
| AgentDown | up == 0 por 2min | Crítica | Reiniciar agente |
| HighErrorRate | error_rate > 5% por 5min | Alta | Investigar causa |
| HighLatency | p95_latency > 2s por 5min | Media | Escalar recursos |
| KafkaLag | consumer_lag > 1000 por 10min | Alta | Verificar consumidores |
| DiskUsage | disk_usage > 80% | Media | Limpiar caché |

### 8.4 Logging Estructurado

```json
{
  "timestamp": "2026-08-30T12:00:00Z",
  "level": "INFO",
  "agent_id": "DINT-001",
  "correlation_id": "uuid-v4",
  "message": "Weather data fetched successfully",
  "context": {
    "source": "NASA_POWER",
    "location": {"lat": 10.5, "lon": -66.9},
    "duration_ms": 1250,
    "records": 7
  }
}
```

---

## 9. Gestión de Riesgos por Agente

### 9.1 Matriz de Riesgos Global

| Riesgo | Probabilidad | Impacto | Agentes Afectados | Mitigación |
|--------|--------------|---------|-------------------|------------|
| Fallo de API externa | Alta | Alto | DINT-001, DINT-002, DINT-003, DINT-004 | Multi-fuente fallback; caché extendido |
| Fallo de Kafka | Baja | Crítico | Todos | Cluster multi-broker; cola local |
| Ataque de seguridad | Media | Crítico | INFR-003, todos | WAF; rate limiting; monitoreo |
| Pérdida de datos | Baja | Alto | Todos | Backups automáticos; replicación |
| Fallo de base de datos | Baja | Crítico | Todos | Réplicas; Point-in-Time Recovery |
| Sobrecarga de recursos | Media | Alto | SCIP-001, SCIP-002, SCIP-003 | Auto-scaling; colas de prioridad |

### 9.2 Planes de Mitigación por Agente

#### DINT-001 (Clima)
- **Riesgo:** API NASA POWER cae
- **Mitigación:** Fallback a Open-Meteo; caché 72h; alerta a usuarios

#### DINT-002 (Satélite)
- **Riesgo:** Sentinel Hub rate limit excedido
- **Mitigación:** Request pooling; priorización por urgencia; caché de imágenes

#### SCIP-001 (Evapotranspiración)
- **Riesgo:** Cálculos incorrectos por datos faltantes
- **Mitigación:** Validación de entrada; datos por defecto regionales; alerta

#### INFR-003 (Seguridad)
- **Riesgo:** Brecha de seguridad
- **Mitigación:** Penetration testing; WAF; incident response plan

---

## 10. Criterios de Aceptación y Validación

### 10.1 Criterios Generales por Agente

| Criterio | Mínimo | Objetivo | Excelente |
|----------|--------|----------|-----------|
| Disponibilidad | 99% | 99.5% | 99.9% |
| Tiempo de respuesta | <2s | <1s | <500ms |
| Tasa de error | <2% | <1% | <0.1% |
| Cobertura de pruebas | 70% | 80% | 90% |
| Documentación | Básica | Completa | Exhaustiva |

### 10.2 Criterios de Aceptación por Fase

#### Fase 1: Fundación
- [ ] Kafka produce y consume mensajes
- [ ] Redis almacena y recupera datos
- [ ] OAuth2 funciona end-to-end
- [ ] RBAC controla acceso correctamente
- [ ] Health checks responden

#### Fase 2: Datos
- [ ] Todas las APIs externas integradas
- [ ] Caché funciona con TTL configurable
- [ ] Calidad de datos validada
- [ ] Rate limiting implementado
- [ ] Exportación CSV/JSON funcional

#### Fase 3: Ciencia
- [ ] FAO-56 calcula ET0 correctamente
- [ ] RUSLE genera mapas de riesgo
- [ ] Pronósticos muestran datos reales
- [ ] NDVI se calcula desde satélite
- [ ] Planificación territorial funcional

#### Fase 4: Negocio
- [ ] Agricultor puede crear parcelas
- [ ] Asesoría personalizada funciona
- [ ] Dashboard gubernamental carga
- [ ] Contenido de capacitación accesible
- [ ] Reportes PDF se generan

#### Fase 5: Infraestructura
- [ ] Offline-first funciona sin internet
- [ ] Push notifications se entregan
- [ ] Sincronización resuelve conflictos
- [ ] Alertas llegan a tiempo

#### Fase 6: Integración
- [ ] Flujo end-to-end completo
- [ ] 5,000 usuarios concurrentes soportados
- [ ] 0 vulnerabilidades críticas
- [ ] UAT aprobado por usuarios

#### Fase 7: Despliegue
- [ ] Producción estable 24h
- [ ] Monitoreo activo
- [ ] Rollback probado
- [ ] Documentación actualizada

---

## Conclusión

Este plan de acción proporciona una hoja de ruta completa y detallada para el desarrollo de los 17 agentes del sistema multi-agente agrícola. Cada agente tiene:

1. **Actividades claramente definidas** con responsables y plazos
2. **Hitos de progreso** medibles y validables
3. **Documentación técnica** completa para continuidad
4. **Protocolos de comunicación** estandarizados
5. **Gestión de riesgos** proactiva

La ejecución secuencial garantiza que cada agente se desarrolle con las dependencias resueltas, permitiendo un progreso constante y escalable hacia el MVP completo.

---

*Documento generado: Agosto 2026*  
*Versión: 2.0*  
*Estado: Plan Maestro de Ejecución*
