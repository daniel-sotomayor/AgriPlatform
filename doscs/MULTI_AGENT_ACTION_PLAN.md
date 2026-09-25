# Multi-Agent Agricultural SaaS Platform - Action Plan

> **Version:** 1.0  
> **Date:** August 2026  
> **Status:** MVP Execution Roadmap (~112 days)  
> **Owner:** Engineering Team  

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Agent Execution Matrix](#2-agent-execution-matrix)
3. [Detailed Action Plan per Agent](#3-detailed-action-plan-per-agent)
4. [Cross-Agent Dependency Map](#4-cross-agent-dependency-map)
5. [Sequential Execution Roadmap](#5-sequential-execution-roadmap)
6. [Documentation Standards](#6-documentation-standards)
7. [Agent Handoff Protocols](#7-agent-handoff-protocols)
8. [Monitoring & Observability](#8-monitoring--observability)

---

## 1. Introduction

### Purpose

This document provides a comprehensive, actionable execution plan for building a multi-agent agricultural SaaS platform. It defines the responsibilities, timelines, dependencies, deliverables, and success criteria for each of the 17 autonomous agents that comprise the system architecture.

### Scope

This action plan covers:

- All 17 agents across 4 architectural layers
- Technical specifications for each agent implementation
- Sequential phase-based execution roadmap (112 days for MVP)
- Inter-agent communication protocols and data contracts
- Documentation standards and operational runbooks
- Monitoring, observability, and alerting requirements

### How to Use This Document

| Audience | Section Focus |
|----------|---------------|
| **Project Manager** | Sections 2, 5 - Matrix and Roadmap |
| **Backend Engineer** | Sections 3, 7 - Agent details and protocols |
| **Data Scientist** | Sections 3.2-3.11 - Scientific agents |
| **DevOps/Platform** | Sections 5, 8 - Deployment and monitoring |
| **QA Engineer** | Sections 3 (Success Criteria), 8 - Testing targets |
| **Technical Writer** | Section 6 - Documentation standards |

### Definitions

| Term | Definition |
|------|------------|
| **Agent** | Autonomous microservice with bounded responsibilities |
| **Saga** | Distributed transaction pattern for multi-step operations |
| **RBAC** | Role-Based Access Control |
| **CMIP6** | Coupled Model Intercomparison Project Phase 6 |
| **RUSLE** | Revised Universal Soil Loss Equation |
| **FAO-56** | FAO Penman-Monteith evapotranspiration standard |

---

## 2. Agent Execution Matrix

| # | Agent ID | Agent Name | Layer | Language | Autonomy | Key Collaborators |
|---|----------|------------|-------|----------|----------|-------------------|
| 1 | ORCH-001 | Master Orchestrator | Orchestration | Node.js | High | All agents |
| 2 | DINT-001 | Climate & Weather Integration | Data Integration | Python | Medium | ORCH-001, SCIP-001, SCIP-003 |
| 3 | DINT-002 | Satellite & Remote Sensing | Data Integration | Python | Medium | ORCH-001, SCIP-004, SCIP-005 |
| 4 | DINT-003 | Soil Intelligence | Data Integration | Python | Medium | ORCH-001, SCIP-002, SCIP-005 |
| 5 | DINT-004 | Hydrological & Water Resources | Data Integration | Python | Medium | ORCH-001, SCIP-001, SCIP-005 |
| 6 | DINT-005 | Agricultural Statistics | Data Integration | Python | Medium | ORCH-001, BUSL-002, BUSL-003 |
| 7 | SCIP-001 | Evapotranspiration & Irrigation Engine | Scientific Processing | Python | High | DINT-001, DINT-004, BUSL-001 |
| 8 | SCIP-002 | Soil Erosion & Conservation | Scientific Processing | Python | High | DINT-003, SCIP-005, BUSL-001 |
| 9 | SCIP-003 | Climate Forecasting & Scenario | Scientific Processing | Python | High | DINT-001, SCIP-005, BUSL-002 |
| 10 | SCIP-004 | Crop Health Monitoring | Scientific Processing | Python | High | DINT-002, BUSL-001, INFR-002 |
| 11 | SCIP-005 | Territorial Planning | Scientific Processing | Python | High | DINT-002, DINT-003, DINT-004, BUSL-002 |
| 12 | BUSL-001 | Farmer Advisory | Business Logic | Node.js | Medium | SCIP-001, SCIP-002, SCIP-004, INFR-002 |
| 13 | BUSL-002 | Government Intelligence | Business Logic | Node.js | Medium | SCIP-003, SCIP-005, DINT-005 |
| 14 | BUSL-003 | Knowledge & Training | Business Logic | Node.js | Low | DINT-005 |
| 15 | INFR-001 | Offline Sync & Cache | Infrastructure | Node.js | High | All frontend-facing agents |
| 16 | INFR-002 | Alert & Notification | Infrastructure | Node.js | High | SCIP-004, BUSL-001, BUSL-002 |
| 17 | INFR-003 | Security & Compliance | Infrastructure | Node.js | High | All agents |

### Autonomy Levels

| Level | Description | Decision Authority |
|-------|-------------|-------------------|
| **High** | Operates independently; escalates only on failure | Full within domain |
| **Medium** | Executes autonomously; reports to orchestrator | Domain with oversight |
| **Low** | Requires orchestrator approval for key actions | Limited; guided |

---

## 3. Detailed Action Plan per Agent

---

### 3.1 Master Orchestrator Agent

#### Agent Profile

| Field | Value |
|-------|-------|
| **ID** | ORCH-001 |
| **Name** | Master Orchestrator Agent |
| **Layer** | Orchestration |
| **Autonomy** | High |
| **Tech Stack** | Node.js + NestJS, Apache Kafka, Redis, PostgreSQL |
| **Port** | 3000 |
| **Health Endpoint** |  |

#### Core Responsibilities

- Intent classification and semantic routing of incoming user requests
- Request decomposition into sub-tasks for parallel agent execution
- Response aggregation and conflict resolution from multiple agents
- Saga pattern implementation for distributed transaction management
- Rate limiting and request throttling across all agents
- Circuit breaker management for downstream agent failures
- Session state management and conversation context preservation

#### Sequential Activity Breakdown

**Phase 1 - Foundation (Days 1-7)**

1. Initialize NestJS project structure with module organization
2. Implement Kafka producer/consumer infrastructure
3. Create intent classification service (rule-based + ML fallback)
4. Build request router with agent registry
5. Implement Redis-based session store
6. Create health check and readiness endpoints
7. Set up structured logging (Winston + correlation IDs)

**Phase 2 - Core Logic (Days 8-14)**

8. Implement Saga orchestrator with compensation logic
9. Build response aggregator with conflict resolution strategies
10. Create circuit breaker wrapper for agent calls
11. Implement request validation middleware (JWT + RBAC)
12. Build retry mechanism with exponential backoff
13. Create agent discovery service
14. Implement request deduplication cache

**Phase 3 - Integration and Hardening (Days 15-21)**

15. Integrate with Security & Compliance Agent for auth flows
16. Build admin dashboard API for orchestrator monitoring
17. Implement A/B testing router for agent versions
18. Create dead letter queue handler for failed messages
19. Build metrics exporter (Prometheus format)
20. Performance testing and optimization
21. Documentation and runbook finalization

#### Milestone Schedule

| Milestone | Day | Deliverable |
|-----------|-----|-------------|
| M1.1 | 7 | Core routing and Kafka infrastructure operational |
| M1.2 | 14 | Saga pattern and response aggregation complete |
| M1.3 | 21 | Full orchestrator with monitoring and DLQ ready |

#### Technical Documentation Required

-  - OpenAPI 3.0 specification
-  - Saga implementation guide
-  - Agent discovery protocol
-  - Kafka message schemas
-  - Operational procedures

#### Operational Runbooks

**ORCH-RB-001: Agent Failure Recovery**



**ORCH-RB-002: Saga Compensation**



#### Dependencies

| Provides To | Requires From |
|-------------|---------------|
| All agents (routing, aggregation) | INFR-003 (auth tokens, RBAC policies) |
| All agents (Saga coordination) | Redis (session state) |
| All agents (request context) | Kafka (message broker) |

#### Success Criteria

| Metric | Target | Measurement |
|--------|--------|-------------|
| Request routing accuracy | >98% | Intent classification tests |
| Response aggregation latency | <200ms p95 | APM metrics |
| Saga completion rate | >99.5% | Transaction logs |
| Circuit breaker response | <50ms | Health check logs |
| Uptime | 99.9% | Infrastructure monitoring |

#### Risk Mitigation

| Risk | Impact | Mitigation |
|------|--------|------------|
| Kafka broker failure | Total system unavailability | Multi-broker cluster; local queue fallback |
| Intent misclassification | Wrong agent routing | Confidence threshold; human-in-the-loop fallback |
| Saga state corruption | Inconsistent transactions | Event sourcing; state snapshots every 100 events |
| Memory leak in session store | Degraded performance | Redis TTL; session size limits; monitoring |

---

### 3.2 Climate & Weather Integration Agent

#### Agent Profile

| Field | Value |
|-------|-------|
| **ID** | DINT-001 |
| **Name** | Climate & Weather Integration Agent |
| **Layer** | Data Integration |
| **Autonomy** | Medium |
| **Tech Stack** | Python + FastAPI, Requests, Celery, Redis, PostgreSQL |
| **Port** | 8001 |
| **Health Endpoint** |  |

#### Core Responsibilities

- Fetch and normalize climate data from NASA POWER API
- Integrate Open-Meteo forecast data (hourly/daily)
- Connect to INAMEH (Venezuela) weather station network
- Retrieve CIIFEN regional climate bulletins
- Implement multi-tier caching (Redis L1, PostgreSQL L2)
- Rate limiting and quota management per external API
- Data quality validation and anomaly flagging
- Temporal aggregation (daily, weekly, monthly, yearly)

#### Sequential Activity Breakdown

**Phase 1 - Core Adapters (Days 1-8)**

1. Set up FastAPI project with async support
2. Implement NASA POWER API client (daily data endpoint)
3. Implement Open-Meteo adapter (forecast + historical)
4. Create INAMEH scraper/API client for Venezuela stations
5. Build CIIFEN bulletin parser (PDF/text extraction)
6. Implement unified data model for climate observations
7. Create PostgreSQL schema for climate data storage
8. Set up Celery task queue for async data fetching

**Phase 2 - Caching & Quality (Days 9-16)**

9. Implement Redis caching layer with TTL strategies
10. Build cache invalidation logic for data updates
11. Create data quality validation pipeline
12. Implement anomaly detection (z-score, IQR methods)
13. Build rate limiter per API source
14. Create retry logic with exponential backoff
15. Implement data normalization (units, timezones)
16. Build temporal aggregation service

**Phase 3 - Integration & Optimization (Days 17-21)**

17. Integrate with Kafka for event publishing
18. Create data export API (CSV, JSON, NetCDF)
19. Implement webhook support for data updates
20. Build Prometheus metrics endpoint
21. Performance testing and query optimization

#### Milestone Schedule

| Milestone | Day | Deliverable |
|-----------|-----|-------------|
| M2.1 | 8 | All 4 API adapters functional with raw data |
| M2.2 | 16 | Caching, quality checks, and rate limiting complete |
| M2.3 | 21 | Production-ready with monitoring and export APIs |

#### Success Criteria

| Metric | Target | Measurement |
|--------|--------|-------------|
| Data freshness | <1 hour for forecasts | Cache timestamp |
| API uptime | >99% per source | Health check logs |
| Cache hit ratio | >85% | Redis metrics |
| Data quality score | >95% valid records | Validation pipeline |
| Fetch latency | <2s p95 | APM metrics |

#### Risk Mitigation

| Risk | Impact | Mitigation |
|------|--------|------------|
| External API downtime | No fresh data | Multi-source fallback; 72h cache |
| Rate limit exceeded | Data gaps | Request pooling; priority queue |
| Data format changes | Parsing failures | Schema validation; adapter versioning |
| INAMEH network issues | Venezuela data gap | Satellite data fallback (NASA POWER) |

---

### 3.3 Satellite & Remote Sensing Agent

#### Agent Profile

| Field | Value |
|-------|-------|
| **ID** | DINT-002 |
| **Name** | Satellite & Remote Sensing Agent |
| **Layer** | Data Integration |
| **Autonomy** | Medium |
| **Tech Stack** | Python + FastAPI, Rasterio, Xarray, Open Data Cube, eo-learn, GDAL, S3/MinIO |
| **Port** | 8002 |

#### Core Responsibilities

- Query and download Sentinel-2 imagery via Copernicus Sentinel Hub
- Fetch MODIS products (NDVI, LST) via NASA Earthdata
- Manage Open Data Cube for local satellite data catalog
- Preprocess imagery (atmospheric correction, cloud masking)
- Generate map tiles for frontend visualization
- Store raw and processed imagery in S3/MinIO
- Maintain spatial index of available imagery

#### Sequential Activity Breakdown

**Phase 1 - Pipeline Setup (Days 1-8)**
1. Provision FastAPI project with async handlers and binary response support.
2. Register Copernicus Sentinel Hub OAuth client and refresh token rotation.
3. Implement Sentinel-2 search client with cloud cover, bbox, and date filters.
4. Implement NASA Earthdata download client for MODIS NDVI/LST products.
5. Create Celery queue definitions for high/medium/low priority imagery jobs.
6. Build scene selection logic: choose lowest cloud cover within requested window.
7. Configure S3/MinIO buckets, lifecycle rules, and folder convention.
8. Add structured logging and job status tracking tables.

**Phase 2 - Preprocessing (Days 9-16)**
9. Implement atmospheric correction wrapper.
10. Build cloud and cloud-shadow masking using SCL and QA bands.
11. Reproject rasters to user CRS and clip to parcel polygons.
12. Generate overview pyramids and overview tiles for fast preview.
13. Create vector tile pipeline (MBTiles) for web and mobile basemaps.
14. Compress rasters with COG profile and verify checksums.
15. Build spatial index metadata records in PostgreSQL/PostGIS.
16. Create search API by bbox, date range, parcel, and sensor.

**Phase 3 - Open Data Cube & Hardening (Days 17-21)**
17. Install and configure Open Data Cube with product definition.
18. Load Sentinel-2 level-2A products into datacube.
19. Implement datacube query API for temporal and spatial subsets.
20. Add derived-product endpoints for precomputed NDVI and NDWI mosaics.
21. Run load, chaos, and soak tests; tune Celery concurrency and S3 throughput.

#### Cronograma de Hitos

| Hito | Día | Entregable |
|------|-----|------------|
| M3.1 | 10 | Sentinel-2 and MODIS download pipelines working |
| M3.2 | 18 | Full preprocessing and tile generation complete |
| M3.3 | 21 | Production-ready with ODC integration and monitoring |

#### Documentación Técnica Requerida
- `docs/agents/dint-002/api-spec.yaml`
- `docs/agents/dint-002/sentinel-hub-guide.md`
- `docs/agents/dint-002/earthdata-guide.md`
- `docs/agents/dint-002/preprocessing-pipeline.md`
- `docs/agents/dint-002/odc-setup.md`
- `docs/agents/dint-002/runbook-download-failure.md`

#### Runbooks Operativos
**DINT-RB-001: Sentinel-2 Download and Ingestion**
1. Receive event `satellite.image.requested` with parcel and date window.
2. Query Open Data Cube; if missing, query Sentinel Hub.
3. Choose best scene by cloud cover and recency.
4. Launch Celery task to download selected bands.
5. Store raw files to S3/MinIO under `satellite/{parcel_id}/{scene_id}/`.
6. Run preprocessing: atmospheric correction, cloud masking, reprojection.
7. Write processed outputs and spatial index metadata.
8. Publish `satellite.image.downloaded` with S3 locations and metadata.

**DINT-RB-002: Tile Generation for Offline Maps**
1. Receive tile request with bbox and zoom levels.
2. Select best available cloud-free mosaic for region.
3. Generate vector/raster tiles for requested zoom levels.
4. Package tiles and upload to CDN origin.
5. Publish `satellite.tiles.ready` event.
6. Update PostgreSQL tile availability record.

#### Dependencias

| Provee a | Requiere de |
|-----------|-------------|
| SCIP-004, SCIP-005, INFR-001 | Sentinel Hub API, NASA Earthdata, S3/MinIO |
| Agentes científicos | PostgreSQL/PostGIS spatial index |

#### Criterios de Éxito

| Métrica | Objetivo | Medición |
|---------|----------|----------|
| Tasa de éxito de descarga | >95% | Job status metrics |
| Tiempo de generación de teselas | <5 min por escena | Job duration logs |
| Frescura de imágenes | <5 días de latencia | Last-updated metadata |
| Tiempo de respuesta API | <500ms | APM metrics |

#### Mitigación de Riesgos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Límite de tasa Sentinel Hub | Descargas fallidas | Cola de prioridad; solicitud de aumento de cuota |
| Fallo de Earthdata | Sin datos MODIS | Respaldo con Sentinel-2 |
| Costo de almacenamiento S3 | Exceder presupuesto | Política de retención; compresión; limpieza automática |
| Escenas con exceso de nubes | Datos no utilizables | Filtro de nubes; programación de reintentos |

---

### 3.4 Soil Intelligence Agent

#### Agent Profile

| Field | Value |
|-------|-------|
| **ID** | DINT-003 |
| **Name** | Soil Intelligence Agent |
| **Layer** | Data Integration |
| **Autonomy** | Medium |
| **Tech Stack** | Python + FastAPI, GeoPandas, Rasterio, Requests, PostgreSQL + PostGIS |
| **Port** | 8003 |

#### Core Responsibilities

- Query ISRIC SoilGrids for global soil property data
- Access USDA Soil Data Access (SDA) for US soils
- Integrate FAO Hand-in-Hand geospatial soil layers
- Extract soil properties by geographic coordinates
- Classify soils using USDA Soil Taxonomy
- Generate soil capability classifications (Land Capability)

#### Sequential Activity Breakdown

**Phase 1 - Data Adapters (Days 1-8)**
1. Initialize FastAPI service and PostgreSQL/PostGIS connection pool.
2. Implement ISRIC SoilGrids client with WCS coverage requests.
3. Implement USDA SDA REST client for SSURGO and STATSGO2.
4. Build FAO Hand-in-Hand parser for WMS/WFS soil layers.
5. Implement coordinate-to-soil query service with CRS handling.
6. Create unified soil property model with units and QA flags.
7. Configure PostGIS schema for vector soil units and raster properties.
8. Add tile/coordinate cache service in Redis.

**Phase 2 - Processing (Days 9-16)**
9. Implement spatial interpolation for soil properties at parcel scale.
10. Build USDA Soil Taxonomy classifier with decision tree rules.
11. Implement land capability classification (Classes I-VIII).
12. Create parcel aggregation service for polygon inputs.
13. Implement limiting-factor detection: depth, drainage, rock fragments.
14. Build spatial query API using ST_Intersects, ST_Within, and raster stats.
15. Implement export endpoints for GeoJSON and Shapefile.
16. Validate classification against reference soil surveys.

**Phase 3 - Integration (Days 17-21)**
17. Integrate Kafka producer for soil data update events.
18. Build complete REST API with auto-generated docs.
19. Add webhooks for downstream cache invalidation.
20. Performance test spatial indexes and query plans.
21. Finalize documentation and runbooks.

#### Cronograma de Hitos

| Hito | Día | Entregable |
|------|-----|------------|
| M4.1 | 8 | Las 3 fuentes de datos de suelo integradas |
| M4.2 | 16 | Clasificación y análisis de capacidad completos |
| M4.3 | 21 | API completa con consultas espaciales y monitoreo |

#### Documentación Técnica Requerida
- `docs/agents/dint-003/api-spec.yaml`
- `docs/agents/dint-003/data-dictionary.md`
- `docs/agents/dint-003/isric-integration.md`
- `docs/agents/dint-003/usda-sda-guide.md`
- `docs/agents/dint-003/classification-methodology.md`
- `docs/agents/dint-003/runbook-soil-query.md`

#### Runbooks Operativos
**DINT-RB-001: Soil Property Query by Parcel**
1. Receive request with coordinates or parcel polygon.
2. Query SoilGrids for target soil properties.
3. If USDA region is available, enrich with SDA data.
4. Interpolate point/block estimates to parcel extent.
5. Classify soil according to USDA Soil Taxonomy.
6. Determine land capability class and limiting factors.
7. Cache result in Redis and return unified response.

#### Dependencias

| Provee a | Requiere de |
|-----------|-------------|
| SCIP-002, SCIP-005, BUSL-001 | ISRIC SoilGrids, USDA SDA, FAO Hand-in-Hand |
| Agentes downstream | PostgreSQL + PostGIS |

#### Criterios de Éxito

| Métrica | Objetivo | Medición |
|---------|----------|----------|
| Tiempo de respuesta (caché) | <1s | APM metrics |
| Tiempo de respuesta (sin caché) | <5s | APM metrics |
| Ratio de acierto de caché | >90% | Redis metrics |
| Precisión de clasificación | >85% | Validation tests |
| Disponibilidad API | >99% | Health checks |

#### Mitigación de Riesgos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| API SoilGrids lenta | Latencia alta | Caché agresivo; pre-cálculo de tiles |
| Datos USDA no disponibles para región | Hueco de precisión | Respaldo con SoilGrids |
| Cambios en API externa | Parsing fallido | Adaptadores versionados; tests de regresión |

---

### 3.5 Hydrological & Water Resources Agent

#### Agent Profile

| Field | Value |
|-------|-------|
| **ID** | DINT-004 |
| **Name** | Hydrological & Water Resources Agent |
| **Layer** | Data Integration |
| **Autonomy** | Medium |
| **Tech Stack** | Python + FastAPI, PySWAT, Requests, Xarray, PostgreSQL + PostGIS |
| **Port** | 8004 |

#### Core Responsibilities

- Fetch real-time river flow data from USGS Water Services
- Integrate reservoir level and storage data
- Provide watershed delineation services
- Run SWAT model simulations for catchment analysis
- Calculate water balance components
- Monitor groundwater level trends

#### Sequential Activity Breakdown

**Phase 1 - Data Integration (Days 1-8)**
1. Initialize FastAPI service and PostgreSQL/PostGIS connection.
2. Implement USGS Water Services client for JSON/XML responses.
3. Build station catalog with geographic search and metadata.
4. Implement parser for instantaneous and daily streamflow values.
5. Configure S3/MinIO storage for model outputs and reports.
6. Create scheduler for near-real-time station updates.
7. Implement historical data cache with TimescaleDB hypertables.
8. Build station lookup API by bbox, state, and watershed.

**Phase 2 - Hydrological Modeling (Days 9-16)**
9. Install and configure PySWAT runtime environment.
10. Implement SWAT model wrapper with parameter templates.
11. Build watershed delineation service using SRTM and Pour Point extraction.
12. Implement water balance components: precipitation, ET, runoff, recharge.
13. Create simulation execution service with job tracking.
14. Implement groundwater trend analysis from observation wells.
15. Build hydrological report generator with charts and tables.
16. Validate model outputs against historical USGS records.

**Phase 3 - API and Optimization (Days 17-21)**
17. Integrate Kafka producer for hydrology events.
18. Build complete REST API with async endpoints.
19. Implement export endpoints for CSV and NetCDF.
20. Performance test SWAT execution and optimize concurrency.
21. Finalize documentation and runbooks.

#### Cronograma de Hitos

| Hito | Día | Entregable |
|------|-----|------------|
| M5.1 | 8 | Integración de datos USGS y catálogo de estaciones |
| M5.2 | 16 | Integración SWAT y balance hídrico completo |
| M5.3 | 21 | API hidrológica completa con capacidades de modelado |

#### Documentación Técnica Requerida
- `docs/agents/dint-004/api-spec.yaml`
- `docs/agents/dint-004/usgs-integration.md`
- `docs/agents/dint-004/swat-setup.md`
- `docs/agents/dint-004/watershed-services.md`
- `docs/agents/dint-004/data-dictionary.md`
- `docs/agents/dint-004/runbook-model-execution.md`

#### Runbooks Operativos
**DINT-RB-001: SWAT Simulation Execution**
1. Receive simulation request with bbox or watershed_id.
2. Validate that basin has required inputs: precip, temp, soil, land use.
3. Prepare SWAT input files and parameter overrides.
4. Execute PySWAT simulation in isolated runtime.
5. Monitor progress by tailing SWAT log output.
6. On failure: inspect error message, fix inputs, and retry once.
7. Extract outputs: streamflow, sediment, nutrients.
8. Store outputs to S3 and register in PostgreSQL.
9. Publish `hydrology.simulation.completed` event.
10. Record metrics: runtime, success/failure, basin id.

#### Dependencias

| Provee a | Requiere de |
|-----------|-------------|
| SCIP-001, SCIP-005, BUSL-001 | USGS Water Services |
| Agentes downstream | PySWAT, S3/MinIO |

#### Criterios de Éxito

| Métrica | Objetivo | Medición |
|---------|----------|----------|
| Frescura de datos | <1 hora para tiempo real | Timestamp de última actualización |
| Tiempo de ejecución SWAT | <30 min por simulación | Job duration logs |
| Precisión de predicción de caudal | NSE > 0.6 | Validation metrics |
| Tiempo de respuesta API | <2s | APM metrics |

#### Mitigación de Riesgos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Fallo de API USGS | Sin datos de caudal | Respaldo con datos históricos locales |
| Tiempo de ejecución SWAT muy largo | Timeouts | Modelo simplificado; caché de resultados |
| Errores de convergencia del modelo | Resultados inválidos | Validación pre-ejecución; defaults seguros |

---

### 3.6 Agricultural Statistics Agent

#### Agent Profile

| Field | Value |
|-------|-------|
| **ID** | DINT-005 |
| **Name** | Agricultural Statistics Agent |
| **Layer** | Data Integration |
| **Autonomy** | Medium |
| **Tech Stack** | Python + FastAPI, Pandas, Requests, PostgreSQL |
| **Port** | 8005 |

#### Core Responsibilities

- Fetch crop production statistics from FAOSTAT
- Integrate USDA NASS crop data and reports
- Access FAO GIEWS food security information
- Aggregate regional and national agricultural data
- Calculate yield trends and anomalies
- Provide commodity price data

#### Sequential Activity Breakdown

**Phase 1 - Source Integration (Days 1-7)**
1. Initialize FastAPI service and PostgreSQL connection.
2. Implement FAOSTAT API client for bulk and time-series queries.
3. Implement USDA NASS Quick Stats client with parameter mapping.
4. Build FAO GIEWS report parser for country briefs.
5. Implement scheduler for monthly and quarterly updates.
6. Create unified agricultural statistics data model.
7. Build basic ETL pipeline with deduplication and upsert logic.

**Phase 2 - Processing (Days 8-14)**
8. Build aggregation service by country, region, crop, and year.
9. Implement yield anomaly detector using z-score and seasonal decomposition.
10. Create trend calculator with linear regression and moving averages.
11. Implement regional comparison service with normalized indices.
12. Build production index generator (PAI, yield gap proxy).
13. Implement query cache for frequent aggregations.
14. Validate results against published FAO and USDA tables.

**Phase 3 - API and Export (Days 15-21)**
15. Integrate Kafka producer for stats update events.
16. Build complete REST API with filtering and pagination.
17. Implement export endpoints for CSV and Excel.
18. Create commodity price query API.
19. Performance test aggregation queries and add indexes.
20. Finalize documentation and runbooks.

#### Cronograma de Hitos

| Hito | Día | Entregable |
|------|-----|------------|
| M6.1 | 7 | Integración de datos FAOSTAT y NASS |
| M6.2 | 14 | Análisis de tendencias y agregación completos |
| M6.3 | 21 | API de estadísticas con capacidades de exportación |

#### Documentación Técnica Requerida
- `docs/agents/dint-005/api-spec.yaml`
- `docs/agents/dint-005/data-dictionary.md`
- `docs/agents/dint-005/faostat-guide.md`
- `docs/agents/dint-005/nass-guide.md`
- `docs/agents/dint-005/giews-guide.md`
- `docs/agents/dint-005/runbook-etl.md`

#### Runbooks Operativos
**DINT-RB-001: Monthly Statistics Update**
1. Trigger: event `stats.monthly.update.scheduled`.
2. Download FAOSTAT production and trade datasets.
3. Download USDA NASS Quick Stats for priority crops.
4. Fetch latest FAO GIEWS country briefs.
5. Run ETL: clean, normalize, deduplicate, and load.
6. Recalculate trends and anomaly flags.
7. Refresh Redis cache for hot aggregations.
8. Publish `stats.data.updated` event.

#### Dependencias

| Provee a | Requiere de |
|-----------|-------------|
| BUSL-002, BUSL-003 | FAOSTAT, USDA NASS, FAO GIEWS |
| Agentes downstream | PostgreSQL |

#### Criterios de Éxito

| Métrica | Objetivo | Medición |
|---------|----------|----------|
| Cobertura de datos | >100 países | Catalog inventory |
| Frecuencia de actualización | Mensual | Scheduler logs |
| Tiempo de respuesta API | <2s | APM metrics |
| Precisión de datos | >99% | Reconciliation tests |

#### Mitigación de Riesgos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Cambios en API FAOSTAT | ETL fallido | Adaptadores versionados; regresión tests |
| Retraso en publicación USDA | Datos desactualizados | Comunicar freshness al usuario; usar año anterior |
| Volumen de datos muy grande | Lentitud | Particiones por año; agregaciones precalculadas |

---

### 3.7 Evapotranspiration & Irrigation Engine Agent

#### Agent Profile

| Field | Value |
|-------|-------|
| **ID** | SCIP-001 |
| **Name** | Evapotranspiration & Irrigation Engine Agent |
| **Layer** | Scientific Processing |
| **Autonomy** | High |
| **Tech Stack** | Python + FastAPI, NumPy, SciPy, Pandas, Celery |
| **Port** | 8011 |

#### Core Responsibilities

- Calculate reference evapotranspiration (ET0) using FAO-56 Penman-Monteith
- Compute crop evapotranspiration (ETc) with crop coefficients (Kc)
- Generate irrigation scheduling recommendations
- Calculate soil water balance and depletion
- Provide water use efficiency metrics
- Support multiple calculation timesteps (daily, weekly, seasonal)
- Generate irrigation advisories based on weather forecasts

#### Sequential Activity Breakdown

**Phase 1 - Core Calculations (Days 1-10)**

1. Set up FastAPI project with scientific computing dependencies
2. Implement FAO-56 Penman-Monteith ET0 calculation
3. Build solar radiation estimation module
4. Implement wind speed adjustment (2m height)
5. Create vapor pressure deficit calculations
6. Build crop coefficient (Kc) database by growth stage
7. Implement ETc calculation (ET0 x Kc)
8. Create dual Kc option (basal + soil evaporation)

**Phase 2 - Irrigation Logic (Days 11-18)**

9. Implement soil water balance model (root zone depletion)
10. Build irrigation scheduling algorithm (depletion-based)
11. Create effective rainfall calculation (USDA-SCS method)
12. Implement net/gross irrigation requirement (application efficiency)
13. Build irrigation method database (drip, sprinkler, surface)
14. Create water use efficiency calculator (WUE, IWUE)
15. Implement forecast-based irrigation adjustment
16. Build multi-crop rotation support

**Phase 3 - API & Integration (Days 19-21)**

17. Create REST API for ET and irrigation queries
18. Implement batch calculation endpoint (multiple parcels)
19. Build irrigation report generator
20. Create Kafka events for irrigation advisories
21. Build monitoring and documentation

#### Cronograma de Hitos

| Hito | Día | Entregable |
|------|-----|------------|
| M7.1 | 10 | FAO-56 ET0 calculation validated |
| M7.2 | 18 | Irrigation scheduling engine complete |
| M7.3 | 21 | Full API with batch processing and reports |

#### Documentación Técnica Requerida
- `docs/agents/scip-001/api-spec.yaml`
- `docs/agents/scip-001/fao56-methodology.md`
- `docs/agents/scip-001/data-dictionary.md`
- `docs/agents/scip-001/kc-database.md`
- `docs/agents/scip-001/runbook-et-calculation.md`
- `docs/agents/scip-001/runbook-irrigation-advisory.md`

#### Runbooks Operativos
**SCIP-RB-001: Daily ET Calculation Run**
1. Receive event `irrigation.et.requested` with parcel_id and date.
2. Load parcel geometry and crop/kc stage from database.
3. Fetch climate inputs from DINT-001 cache or live API.
4. Compute ET0 using FAO-56 Penman-Monteith.
5. Apply crop coefficient and compute ETc.
6. Store result with QA flags and publish `irrigation.et.computed`.
7. Return ETc and recommendation to caller.

**SCIP-RB-002: Irrigation Advisory Generation**
1. Receive event `irrigation.advisory.requested` with parcel_id and horizon.
2. Retrieve soil water balance state and recent ETc values.
3. Calculate effective rainfall from DINT-001 forecast.
4. Determine depletion-based irrigation requirement.
5. Apply application efficiency by irrigation method.
6. Generate advisory with liters/ha and schedule.
7. Publish `irrigation.advisory.ready` and cache result.

#### Dependencias

| Provee a | Requiere de |
|-----------|-------------|
| BUSL-001 (recommendations), SCIP-002 (soil water inputs) | DINT-001 (climate), DINT-004 (water availability) |
| Agentes downstream | PostgreSQL, Redis |

#### Criterios de Éxito

| Métrica | Objetivo | Medición |
|---------|----------|----------|
| Precisión de ET0 | +/-0.5 mm/día | Validation against reference |
| Precisión de recomendación de riego | >85% | Field comparison |
| Tiempo de cálculo | <100ms por parcela | APM metrics |
| Tiempo de respuesta API | <500ms | APM metrics |

#### Mitigación de Riesgos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Datos climáticos faltantes | Cálculo inválido | Fallback a estaciones locales; cache extendida |
| Errores en coeficientes Kc | Recomendación errónea | Validación de rangos; defaults por cultivo |
| Carga pesada en batch | Timeouts | Colas Celery; caché de resultados |

---

### 3.8 Soil Erosion & Conservation Agent

#### Agent Profile

| Field | Value |
|-------|-------|
| **ID** | SCIP-002 |
| **Name** | Soil Erosion & Conservation Agent |
| **Layer** | Scientific Processing |
| **Autonomy** | High |
| **Tech Stack** | Python + FastAPI, GeoPandas, Rasterio, NumPy, SAGA GIS |
| **Port** | 8012 |

#### Core Responsibilities

- Calculate soil loss using RUSLE model (A = R x K x LS x C x P)
- Compute rainfall erosivity factor (R) from precipitation data
- Determine soil erodibility factor (K) from soil properties
- Calculate slope length and steepness factor (LS) from DEM
- Estimate cover-management factor (C) from land use/land cover
- Compute support practice factor (P) from conservation practices
- Generate erosion risk maps and classifications
- Recommend conservation practices based on erosion severity

#### Sequential Activity Breakdown

**Phase 1 - RUSLE Factors (Days 1-8)**
1. Initialize FastAPI service with GeoPandas, Rasterio, NumPy, and SAGA GIS.
2. Implement rainfall erosivity factor (R) from precipitation data and station records.
3. Build soil erodibility factor (K) from soil properties and texture.
4. Implement slope length and steepness factor (LS) from DEM derivatives.
5. Create cover-management factor (C) from land use/land cover maps.
6. Implement support practice factor (P) from conservation practice catalog.
7. Build RUSLE annual/long-term soil loss calculator.
8. Add unit validation and QA checks for factor inputs.

**Phase 2 - Spatial Analysis (Days 9-16)**
9. Build raster-based RUSLE mapping workflow at target resolution.
10. Implement erosion risk classification and severity thresholds.
11. Create conservation practice recommendation engine.
12. Build parcel-level erosion summary and reporting.
13. Implement temporal erosion trend analysis.
14. Create export endpoints for raster and vector risk maps.
15. Validate modeled erosion against measured plot data.
16. Performance test raster workflows and optimize memory usage.

**Phase 3 - API and Integration (Days 17-21)**
17. Integrate Kafka producer for erosion assessment events.
18. Build complete REST API with spatial query support.
19. Implement webhook notifications when risk thresholds are exceeded.
20. Add monitoring, logging, and Prometheus metrics.
21. Finalize documentation and runbooks.

#### Cronograma de Hitos

| Hito | Día | Entregable |
|------|-----|------------|
| M8.1 | 10 | Todos los factores RUSLE implementados y validados |
| M8.2 | 18 | Análisis espacial y mapeo de riesgo completos |
| M8.3 | 21 | API completa con recomendaciones de conservación |

#### Documentación Técnica Requerida
- `docs/agents/scip-002/api-spec.yaml`
- `docs/agents/scip-002/rusle-methodology.md`
- `docs/agents/scip-002/data-dictionary.md`
- `docs/agents/scip-002/conservation-practices.md`
- `docs/agents/scip-002/runbook-erosion-assessment.md`

#### Runbooks Operativos
**SCIP-RB-001: Parcel Erosion Assessment**
1. Receive request with parcel polygon and optional practice scenario.
2. Fetch soil, climate, topography, and land cover inputs.
3. Compute R, K, LS, C, and P factors.
4. Calculate RUSLE soil loss and classify risk.
5. Recommend conservation practices by severity class.
6. Store result and publish `erosion.assessment.completed`.
7. Return summary and downloadable report.

#### Dependencias

| Provee a | Requiere de |
|-----------|-------------|
| BUSL-001 (conservation advice), SCIP-005 (territorial erosion layers) | DINT-003 (soil), DINT-001 (precip), DEM/land cover |
| Agentes downstream | PostgreSQL/PostGIS, S3/MinIO |

#### Criterios de Éxito

| Métrica | Objetivo | Medición |
|---------|----------|----------|
| Precisión del cálculo RUSLE | +/-10% vs medido | Validation datasets |
| Resolución del mapa de riesgo | 30m | Output raster metadata |
| Tiempo de respuesta API | <2s | APM metrics |
| Cobertura de recomendaciones | Todas las prácticas USDA | Catalog inventory |

#### Mitigación de Riesgos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| DEM con errores | LS incorrecto | Limpiar SRTM holes; validar pendientes |
| Factores C/P desactualizados | Resultado poco fiable | Usar cobertura actualizada; defaults conservadores |
| Procesamiento raster pesado | Timeout o OOM | Chunking y clustering; caché de factores base |

---

### 3.9 Climate Forecasting & Scenario Agent

#### Agent Profile

| Field | Value |
|-------|-------|
| **ID** | SCIP-003 |
| **Name** | Climate Forecasting & Scenario Agent |
| **Layer** | Scientific Processing |
| **Autonomy** | High |
| **Tech Stack** | Python + FastAPI, Xarray, NumPy, SciPy, Dask, Celery |
| **Port** | 8013 |

#### Core Responsibilities

- Integrate ECMWF/GFS numerical weather prediction data
- Generate short-term weather forecasts (1-7 days)
- Produce medium-range forecasts (8-14 days)
- Downscale CMIP6 climate projections
- Generate seasonal climate outlooks
- Calculate climate indices (SPI, SPEI, growing degree days)
- Provide climate change scenario analysis (SSP1-2.6, SSP2-4.5, SSP5-8.5)
- Support agroclimatic niche identification

#### Sequential Activity Breakdown

**Phase 1 - NWP Integration (Days 1-8)**
1. Initialize FastAPI service with Xarray, Dask, and Celery.
2. Implement ECMWF/GFS gridded data ingestion pipeline.
3. Build short-term forecast extraction for days 1-7.
4. Implement medium-range forecast extraction for days 8-14.
5. Create forecast validation and bias correction module.
6. Build API for point and polygon forecast queries.
7. Implement caching of forecast grids in Zarr/S3.
8. Add forecast metadata: model, run time, lead time, skill scores.

**Phase 2 - Seasonal and Climate Scenarios (Days 9-16)**
9. Implement CMIP6 data catalog and subsetting workflow.
10. Build downscaling workflow to target resolution.
11. Implement seasonal outlook generation for multiple lead times.
12. Create climate indices: SPI, SPEI, growing degree days.
13. Implement climate scenario comparison across SSPs.
14. Build agroclimatic niche identification workflow.
15. Add trend and change-detection analytics.
16. Validate downscaled outputs against station data.

**Phase 3 - API and Integration (Days 17-21)**
17. Integrate Kafka producer for forecast and scenario events.
18. Build complete REST API with async endpoints.
19. Implement export endpoints for NetCDF and CSV.
20. Add monitoring, logging, and Prometheus metrics.
21. Finalize documentation and runbooks.

#### Cronograma de Hitos

| Hito | Día | Entregable |
|------|-----|------------|
| M9.1 | 10 | Integración NWP y pronósticos a corto plazo |
| M9.2 | 18 | Downscaling CMIP6 y pronósticos estacionales |
| M9.3 | 21 | Análisis de escenarios completo e índices climáticos |

#### Documentación Técnica Requerida
- `docs/agents/scip-003/api-spec.yaml`
- `docs/agents/scip-003/data-dictionary.md`
- `docs/agents/scip-003/ecmwf-gfs-guide.md`
- `docs/agents/scip-003/cmip6-downscaling.md`
- `docs/agents/scip-003/climate-indices.md`
- `docs/agents/scip-003/runbook-forecast-generation.md`

#### Runbooks Operativos
**SCIP-RB-001: Seasonal Forecast Generation**
1. Receive scheduled event for seasonal forecast run.
2. Download latest CMIP6 ensemble subsets for target region.
3. Run downscaling and bias correction pipeline.
4. Compute SPI, SPEI, and growing degree days.
5. Generate scenario comparison report.
6. Store outputs to S3 and register in PostgreSQL.
7. Publish `climate.forecast.seasonal.ready` event.

#### Dependencias

| Provee a | Requiere de |
|-----------|-------------|
| BUSL-002 (policy scenarios), SCIP-001 (forecast-based irrigation), SCIP-005 (future planning) | DINT-001 (observations), CMIP6 datasets |
| Agentes downstream | PostgreSQL, S3/MinIO |

#### Criterios de Éxito

| Métrica | Objetivo | Medición |
|---------|----------|----------|
| Precisión de pronóstico (Tmax) | RMSE < 2°C al día 3 | Validation metrics |
| Habilidad estacional | ROC > 0.6 | ROC metrics |
| Resolución de downscaling | 10km | Output resolution |
| Tiempo de respuesta API | <3s | APM metrics |

#### Mitigación de Riesgos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Retraso en datos ECMWF | Pronósticos obsoletos | GFS como respaldo; pronóstico por estación |
| Costo computacional CMIP6 | Lentitud | Muestreo de ensemble; caché de resultados |
| Sesgo regional sin corregir | Error sistemático | Bias correction contra estaciones locales |

---

### 3.10 Crop Health Monitoring Agent

#### Agent Profile

| Field | Value |
|-------|-------|
| **ID** | SCIP-004 |
| **Name** | Crop Health Monitoring Agent |
| **Layer** | Scientific Processing |
| **Autonomy** | High |
| **Tech Stack** | Python + FastAPI, Rasterio, NumPy, SciPy, scikit-learn, TensorFlow/PyTorch |
| **Port** | 8014 |

#### Core Responsibilities

- Calculate NDVI from Sentinel-2 imagery (B08, B04)
- Compute NDWI for water stress detection (B08, B11)
- Detect nitrogen deficiency using vegetation indices
- Generate crop stress alerts based on anomaly detection
- Perform temporal analysis of vegetation health
- Identify pest and disease risk zones
- Estimate crop yield potential from vegetation indices
- Support precision agriculture variable rate applications

#### Sequential Activity Breakdown

**Phase 1 - Vegetation Indices (Days 1-8)**
1. Initialize FastAPI service with Rasterio, NumPy, SciPy, and scikit-learn.
2. Implement Sentinel-2 NDVI calculator from B08 and B04.
3. Implement NDWI calculator from B08 and B11 for water stress.
4. Build temporal index compositing and smoothing pipeline.
5. Implement cloud-masked index generation with QA filtering.
6. Create index-by-parcel extractor and statistics service.
7. Build index visualization layers for MapLibre frontend.
8. Add unit tests and reference validation for index math.

**Phase 2 - Stress Detection and Alerts (Days 9-16)**
9. Implement nitrogen deficiency detection using threshold and ML models.
10. Build anomaly detection for vegetation time series.
11. Create crop stress alert engine with severity levels.
12. Implement yield potential estimator from peak greenness.
13. Build pest and disease risk scoring from vegetation patterns.
14. Create variable-rate application support outputs.
15. Implement alert generation and handoff to INFR-002.
16. Validate alerts against ground truth and agronomist labels.

**Phase 3 - API and Integration (Days 17-21)**
17. Integrate Kafka producer for crop health events.
18. Build complete REST API with parcel and time-range queries.
19. Implement export endpoints for GeoJSON and CSV.
20. Add monitoring, logging, and Prometheus metrics.
21. Finalize documentation and runbooks.

#### Cronograma de Hitos

| Hito | Día | Entregable |
|------|-----|------------|
| M10.1 | 10 | Pipeline de cálculo NDVI/NDWI |
| M10.2 | 18 | Sistema de detección de estrés y alertas |
| M10.3 | 21 | API completa de salud de cultivos con modelos ML |

#### Documentación Técnica Requerida
- `docs/agents/scip-004/api-spec.yaml`
- `docs/agents/scip-004/data-dictionary.md`
- `docs/agents/scip-004/ndvi-ndwi-methodology.md`
- `docs/agents/scip-004/stress-detection.md`
- `docs/agents/scip-004/runbook-crop-health.md`

#### Runbooks Operativos
**SCIP-RB-001: Crop Health Assessment for Parcel**
1. Receive event `crop.health.assess requested` with parcel_id and date range.
2. Load available Sentinel-2 scenes for parcel extent.
3. Calculate NDVI, NDWI, and auxiliary indices per scene.
4. Run stress detection models and anomaly detection.
5. Classify parcel health status and dominant stress type.
6. Generate alert if thresholds are exceeded.
7. Publish `crop.health.assessed` event with summary and alert flag.
8. Return index time series and current health status.

#### Dependencias

| Provee a | Requiere de |
|-----------|-------------|
| BUSL-001 (farmer alerts), INFR-002 (push alerts) | DINT-002 (satellite imagery) |
| Agentes downstream | PostgreSQL, S3/MinIO |

#### Criterios de Éxito

| Métrica | Objetivo | Medición |
|---------|----------|----------|
| Precisión NDVI | +/-0.05 vs ground truth | Validation datasets |
| Precisión de detección de estrés | >80% | Validation datasets |
| Latencia de alerta | <24h desde adquisición | Event timestamps |
| Tiempo de respuesta API | <1s | APM metrics |

#### Mitigación de Riesgos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Imágenes con exceso de nubes | Índices inválidos | Filtro QA; composición temporal |
| Modelo ML sobreajustado | Falsos positivos | Validación cruzada; umbrales conservadores |
| Latencia en procesamiento | Alertas tardías | Pipeline asíncrono; caché de escenas |

---

### 3.11 Territorial Planning Agent

#### Agent Profile

| Field | Value |
|-------|-------|
| **ID** | SCIP-005 |
| **Name** | Territorial Planning Agent |
| **Layer** | Scientific Processing |
| **Autonomy** | High |
| **Tech Stack** | Python + FastAPI, GeoPandas, Rasterio, Xarray, PostgreSQL + PostGIS |
| **Port** | 8015 |

#### Core Responsibilities

- Generate flood risk zones from LIDAR and rainfall data
- Model future river flows under climate scenarios
- Analyze land use/land cover change
- Identify agroclimatic niches for crop expansion
- Support watershed management planning
- Generate territorial ordering proposals
- Calculate environmental vulnerability indices
- Provide multi-criteria suitability analysis

#### Sequential Activity Breakdown

**Phase 1 - Flood Zoning and Hydrology (Days 1-8)**
1. Initialize FastAPI service with GeoPandas, Rasterio, Xarray, and PostGIS.
2. Implement LIDAR-derived DEM preprocessing and pit filling.
3. Build floodplain mapping workflow using HAND and rainfall-runoff models.
4. Integrate DINT-004 hydrological outputs for riverine flooding.
5. Implement hydraulic routing for upstream-to-downstream propagation.
6. Create flood depth and hazard classification maps.
7. Build API for flood zone queries by bbox and return period.
8. Validate flood maps against historical event records.

**Phase 2 - Land Use and Climate Projections (Days 9-16)**
9. Implement land use/land cover change detection workflow.
10. Build CMIP6-based future flow and runoff projections.
11. Implement agroclimatic niche identification for crop suitability.
12. Create environmental vulnerability index computation.
13. Build watershed management planning support tools.
14. Implement territorial ordering proposal generator.
15. Create multi-criteria suitability analysis module.
16. Validate projections against regional climate assessments.

**Phase 3 - API and Integration (Days 17-21)**
17. Integrate Kafka producer for territorial planning events.
18. Build complete REST API with spatial query support.
19. Implement export endpoints for Shapefile, GeoJSON, and PDF reports.
20. Add monitoring, logging, and Prometheus metrics.
21. Finalize documentation and runbooks.

#### Cronograma de Hitos

| Hito | Día | Entregable |
|------|-----|------------|
| M11.1 | 10 | Zonificación de inundaciones y modelado hidrológico |
| M11.2 | 18 | Cambio de uso de suelo y proyecciones climáticas |
| M11.3 | 21 | API completa de planificación territorial |

#### Documentación Técnica Requerida
- `docs/agents/scip-005/api-spec.yaml`
- `docs/agents/scip-005/data-dictionary.md`
- `docs/agents/scip-005/flood-modeling.md`
- `docs/agents/scip-005/cmip6-projections.md`
- `docs/agents/scip-005/land-use-change.md`
- `docs/agents/scip-005/runbook-territorial-analysis.md`

#### Runbooks Operativos
**SCIP-RB-001: Territorial Planning Report**
1. Receive request with region, scenario, and analysis type.
2. Load required inputs: DEM, land use, climate projections, soil data.
3. Execute selected workflows: flood, suitability, or niche analysis.
4. Aggregate results into standardized report artifacts.
5. Store outputs to S3 and register metadata.
6. Publish `territorial.plan.ready` event with download links.

#### Dependencias

| Provee a | Requiere de |
|-----------|-------------|
| BUSL-002 (government planning), INFR-001 (offline territorial data) | DINT-002, DINT-003, DINT-004, CMIP6 datasets |
| Agentes downstream | PostgreSQL/PostGIS, S3/MinIO |

#### Criterios de Éxito

| Métrica | Objetivo | Medición |
|---------|----------|----------|
| Precisión de zonas de inundación | >85% vs eventos históricos | Validation metrics |
| Tiempo de procesamiento | <10 min por cuenca | Job duration logs |
| Resolución espacial | 30m | Output metadata |
| Tiempo de respuesta API | <5s | APM metrics |

#### Mitigación de Riesgos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| DEM con ruido | Modelado incorrecto | Limpiar SRTM; filtros de pendiente |
| Proyecciones CMIP6 muy pesadas | Lentitud | Submuestreo; resultados cacheados |
| Cambios de uso no calibrados | Incertidumbre alta | Validación local; intervalos de confianza |

---

### 3.12 Farmer Advisory Agent

#### Agent Profile

| Field | Value |
|-------|-------|
| **ID** | BUSL-001 |
| **Name** | Farmer Advisory Agent |
| **Layer** | Business Logic |
| **Autonomy** | Medium |
| **Tech Stack** | Node.js + NestJS, PostgreSQL, PDF generation (Puppeteer) |
| **Port** | 3012 |

#### Core Responsibilities

- Manage farmer user context and preferences
- Handle parcel registration and geofencing
- Personalize agricultural recommendations
- Generate PDF advisory reports
- Coordinate multi-source advisory compilation
- Track farmer feedback and satisfaction
- Support multiple languages (ES, EN, PT)
- Manage subscription tiers and feature access

#### Sequential Activity Breakdown

**Phase 1 (Days 1-7): Core User and Parcel Services**
1. Initialize NestJS module with user, parcel, and subscription entities.
2. Implement user registration, profile, and preference storage.
3. Build parcel CRUD with MapLibre-compatible GeoJSON geometry storage.
4. Implement geofencing validation and duplicate-parcel detection.
5. Integrate INFR-003 auth middleware for protected endpoints.
6. Build basic advisory compilation from SCIP outputs.
7. Add request tracing and structured logging.

**Phase 2 (Days 8-14): Personalization and Reporting**
8. Implement personalization engine based on crop, region, and history.
9. Build recommendation assembler from multiple SCIP agents.
10. Create PDF report generator with Puppeteer or PDFKit.
11. Implement feedback collection and satisfaction tracking.
12. Build notification preference and subscription tier enforcement.
13. Integrate INFR-002 for push-ready advisory summaries.
14. Add caching layer for repeated advisory requests.

**Phase 3 (Days 15-21): Localization and Hardening**
15. Implement i18n service for ES, EN, and PT.
16. Build multi-crop rotation advisory support.
17. Implement offline-aware advisory sync metadata.
18. Create admin endpoints for subscription management.
19. Add monitoring, metrics, and error tracking.
20. Finalize documentation and runbooks.

#### Cronograma de Hitos

| Hito | Día | Entregable |
|------|-----|------------|
| M12.1 | 7 | Gestión de usuario y parcelas funcionando |
| M12.2 | 14 | Asesoría personalizada y reportes PDF |
| M12.3 | 21 | API completa de asesoría agrícola con i18n |

#### Documentación Técnica Requerida
- `docs/agents/busl-001/api-spec.yaml`
- `docs/agents/busl-001/data-dictionary.md`
- `docs/agents/busl-001/personalization-rules.md`
- `docs/agents/busl-001/report-templates.md`
- `docs/agents/busl-001/runbook-farmer-onboarding.md`
- `docs/agents/busl-001/runbook-advisory-generation.md`

#### Runbooks Operativos
**BUSL-RB-001: Farmer Onboarding Flow**
1. User completes registration and email verification via INFR-003.
2. User opens map and draws parcel polygon.
3. Validate geometry and reject self-intersections.
4. Reverse-geocode region and suggest default crop list.
5. Create subscription record in trial or paid state.
6. Trigger initial ET and soil intelligence lookups.
7. Publish `farmer.onboarded` event.

**BUSL-RB-002: Daily Advisory Generation**
1. Scheduled trigger for active parcels.
2. For each parcel: compile weather, ET, soil, and health inputs.
3. Apply personalization weights and thresholds.
4. Generate advisory text and optional PDF.
5. Queue notification via INFR-002 if alerts exist.
6. Cache result and publish `farmer.advisory.ready`.

#### Dependencias

| Provee a | Requiere de |
|-----------|-------------|
| Frontend mobile/web, INFR-002 (alert payloads) | SCIP-001, SCIP-002, SCIP-004, INFR-002 |
| Agentes downstream | PostgreSQL, Redis, S3/MinIO |

#### Criterios de Éxito

| Métrica | Objetivo | Medición |
|---------|----------|----------|
| Puntuación de relevancia de asesoría | >85% | User feedback and A/B tests |
| Tiempo de generación de reporte | <10s | Job duration logs |
| Satisfacción del usuario | >4.0/5.0 | Survey and retention metrics |
| Tiempo de respuesta API | <500ms | APM metrics |

#### Mitigación de Riesgos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Geometrías inválidas | Errores en análisis | Validación de polígonos; mensajes de usuario claros |
| Personalización imprecisa | Baja adopción | Pruebas A/B; feedback loop explícito |
| PDF generation failures | Soporte afectado | Plantillas alternativas; reintentos asíncronos |

---

### 3.13 Government Intelligence Agent

#### Agent Profile

| Field | Value |
|-------|-------|
| **ID** | BUSL-002 |
| **Name** | Government Intelligence Agent |
| **Layer** | Business Logic |
| **Autonomy** | Medium |
| **Tech Stack** | Node.js + NestJS, PostgreSQL, Apache Superset integration |
| **Port** | 3013 |

#### Core Responsibilities

- Aggregate data for government dashboards
- Support policy scenario modeling
- Enable bulk data export (CSV, Shapefile, GeoJSON)
- Provide multi-parcel and regional analysis
- Generate statistical reports for planning
- Support early warning system coordination
- Manage institutional user roles
- Provide API for third-party integrations

#### Sequential Activity Breakdown

**Phase 1 (Days 1-7): Dashboard and Analytics Foundation**
1. Initialize NestJS module for government-facing endpoints.
2. Implement institutional user and role management.
3. Build multi-parcel and regional aggregation services.
4. Create dashboard data API with time-series and spatial summaries.
5. Implement RBAC enforcement for institutional data access.
6. Build cached query layer for heavy aggregations.
7. Add audit logging and access tracking.

**Phase 2 (Days 8-14): Policy Modeling and Bulk Export**
8. Implement policy scenario modeling inputs and parameters.
9. Build scenario comparison service across climate and land-use assumptions.
10. Create bulk export API for CSV, Shapefile, and GeoJSON.
11. Implement early warning coordination endpoints.
12. Build statistical report generator for planning documents.
13. Add third-party API gateway with rate limiting and keys.
14. Validate exports against government GIS standards.

**Phase 3 (Days 15-21): Integration and Hardening**
15. Integrate Kafka consumers for government-relevant events.
16. Build alert dashboard for institutional users.
17. Implement batch job scheduler for recurring regional reports.
18. Add monitoring, metrics, and SLA tracking.
19. Finalize documentation and runbooks.

#### Cronograma de Hitos

| Hito | Día | Entregable |
|------|-----|------------|
| M13.1 | 7 | Agregación de dashboards y analíticas básicas |
| M13.2 | 14 | Modelado de políticas y exportación bulk |
| M13.3 | 21 | API completa de inteligencia gubernamental |

#### Documentación Técnica Requerida
- `docs/agents/busl-002/api-spec.yaml`
- `docs/agents/busl-002/data-dictionary.md`
- `docs/agents/busl-002/policy-modeling.md`
- `docs/agents/busl-002/export-formats.md`
- `docs/agents/busl-002/runbook-government-dashboard.md`

#### Runbooks Operativos
**BUSL-RB-001: Government Dashboard Data Refresh**
1. Scheduled trigger refreshes aggregated datasets.
2. Invalidate affected Redis cache partitions.
3. Recompute regional aggregates from SCIP and DINT outputs.
4. Update dashboard materialized views or summaries.
5. Publish `government.dashboard.updated` event.

**BUSL-RB-002: Bulk Export Request**
1. Receive export request with filters and format.
2. Validate user role and data access scope.
3. Query underlying datasets and apply filters.
4. Generate export file in requested format.
5. Upload to S3/MinIO and create signed download URL.
6. Publish `government.export.ready` event.

#### Dependencias

| Provee a | Requiere de |
|-----------|-------------|
| Dashboards institucionales, APIs de terceros | SCIP-003, SCIP-005, DINT-005 |
| Agentes downstream | PostgreSQL, Redis, S3/MinIO |

#### Criterios de Éxito

| Métrica | Objetivo | Medición |
|---------|----------|----------|
| Tiempo de carga del dashboard | <3s | Frontend timing and RUM |
| Generación de exportación | <30s para 10k registros | Job duration logs |
| Usuarios concurrentes soportados | >100 | Load tests |
| Tiempo de respuesta API | <2s | APM metrics |

#### Mitigación de Riesgos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Consultas pesadas | Lentitud o caídas | Agregaciones precalculadas; read replicas |
| Exportaciones muy grandes | Timeouts | Jobs asíncronos; paginación; límites de tamaño |
| Datos sensibles mal filtrados | Brecha de seguridad | RBAC estricto; auditoría; pruebas automatizadas |

---

### 3.14 Knowledge & Training Agent

#### Agent Profile

| Field | Value |
|-------|-------|
| **ID** | BUSL-003 |
| **Name** | Knowledge & Training Agent |
| **Layer** | Business Logic |
| **Autonomy** | Low |
| **Tech Stack** | Node.js + NestJS, PostgreSQL, CDN for media |
| **Port** | 3014 |

#### Core Responsibilities

- Manage educational content and articles
- Curate best practices by crop and region
- Deliver localized training materials
- Support multimedia content (video, images, PDFs)
- Track user learning progress
- Provide search and content discovery
- Integrate with agricultural extension services
- Support content versioning and moderation

#### Sequential Activity Breakdown

**Phase 1 (Days 1-7): Content Management Foundation**
1. Initialize NestJS module with content entities and media handling.
2. Implement article CRUD with versioning and moderation flags.
3. Build crop and region taxonomy for content tagging.
4. Create multimedia upload pipeline with CDN origin integration.
5. Implement basic full-text search over titles and bodies.
6. Add content status workflow: draft, review, published, archived.
7. Configure PostgreSQL full-text search indexes.

**Phase 2 (Days 8-14): Localization and Progress Tracking**
8. Implement i18n content variants and locale fallbacks.
9. Build localized training-path recommendations by crop and region.
10. Implement user learning progress and completion tracking.
11. Create content discovery API with tags, search, and popularity.
12. Build extension-service integration endpoints.
13. Implement content recommendation engine based on user profile.
14. Add moderation queue and audit trail for content changes.

**Phase 3 (Days 15-21): Hardening and Delivery**
15. Integrate Kafka producer for content update events.
16. Build CDN-backed media delivery endpoints.
17. Implement webhook notifications for new publications.
18. Add caching, monitoring, and metrics.
19. Finalize documentation and runbooks.

#### Cronograma de Hitos

| Hito | Día | Entregable |
|------|-----|------------|
| M14.1 | 7 | Sistema de gestión de contenidos |
| M14.2 | 14 | Búsqueda, localización y seguimiento de progreso |
| M14.3 | 21 | Base de conocimiento completa con multimedia |

#### Documentación Técnica Requerida
- `docs/agents/busl-003/api-spec.yaml`
- `docs/agents/busl-003/data-dictionary.md`
- `docs/agents/busl-003/content-model.md`
- `docs/agents/busl-003/localization.md`
- `docs/agents/busl-003/runbook-content-publishing.md`

#### Runbooks Operativos
**BUSL-RB-001: Content Publishing Workflow**
1. Author submits article in draft state.
2. Moderator reviews content and metadata.
3. Publish workflow assigns locale variants and tags.
4. Search index is updated.
5. CDN purge is triggered for affected paths.
6. `knowledge.content.published` event is emitted.

#### Dependencias

| Provee a | Requiere de |
|-----------|-------------|
| Frontend content screens, BUSL-001/BUSL-002 contextual help | DINT-005 (statistics and news inputs) |
| Agentes downstream | PostgreSQL, CDN/S3 |

#### Criterios de Éxito

| Métrica | Objetivo | Medición |
|---------|----------|----------|
| Tiempo de búsqueda de contenido | <500ms | Search API metrics |
| Entrega de medios | Respaldado por CDN | Cache hit and latency metrics |
| Cobertura de contenido | >500 artículos | CMS inventory |
| Disponibilidad API | >99% | Health checks |

#### Mitigación de Riesgos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Contenido desactualizado | Pérdida de confianza | Fechas de vigencia; revisión periódica |
| Búsqueda imprecisa | Baja utilización | Sinónimos; mejora continua de ranking |
| Costo de CDN | Presupuesto excedido | Política de caché; compresión; purgas selectivas |

---

### 3.15 Offline Sync & Cache Agent

#### Agent Profile

| Field | Value |
|-------|-------|
| **ID** | INFR-001 |
| **Name** | Offline Sync & Cache Agent |
| **Layer** | Infrastructure |
| **Autonomy** | High |
| **Tech Stack** | Node.js + NestJS, IndexedDB/Realm, Service Workers |
| **Port** | 3015 |

#### Core Responsibilities

- Implement client-side data caching (IndexedDB)
- Manage offline data synchronization queues
- Resolve sync conflicts (last-write-wins / manual merge)
- Cache vector tiles for offline map viewing
- Support background sync on connectivity restore
- Manage cache size and eviction policies
- Provide sync status indicators
- Handle large file downloads for offline use

#### Sequential Activity Breakdown

**Phase 1 (Days 1-7): Caching and Offline Storage**
1. Initialize NestJS service for sync orchestration and cache policies.
2. Define offline data contracts per module and device type.
3. Implement IndexedDB/Realm schema migration strategy for mobile/web.
4. Build service worker cache strategy for map tiles and static assets.
5. Implement parcel and advisory local persistence layer.
6. Add cache versioning and invalidation rules.
7. Build offline indicator state machine for frontend consumption.

**Phase 2 (Days 8-14): Sync Queue and Conflict Resolution**
8. Implement sync queue with operation log and retry state.
9. Build conflict resolution strategies: last-write-wins and manual merge.
10. Create background sync trigger on connectivity restore.
11. Implement vector tile pre-download and regional caching.
12. Build cache eviction policies based on storage pressure and usage.
13. Add sync status API for UI indicators.
14. Test conflict scenarios and data integrity after reconnect.

**Phase 3 (Days 15-21): Large Files and Hardening**
15. Implement large-file download manager with resume support.
16. Build tile bundle generation and expiry logic.
17. Integrate with INFR-002 for offline-ready notification payloads.
18. Add monitoring, metrics, and error tracking.
19. Finalize documentation and runbooks.

#### Cronograma de Hitos

| Hito | Día | Entregable |
|------|-----|------------|
| M15.1 | 7 | Almacenamiento en caché básico y capacidades offline |
| M15.2 | 14 | Cola de sincronización y resolución de conflictos |
| M15.3 | 21 | Soporte offline completo con cache de teselas |

#### Documentación Técnica Requerida
- `docs/agents/infr-001/api-spec.yaml`
- `docs/agents/infr-001/offline-data-contracts.md`
- `docs/agents/infr-001/sync-protocol.md`
- `docs/agents/infr-001/conflict-resolution.md`
- `docs/agents/infr-001/runbook-offline-recovery.md`

#### Runbooks Operativos
**INFR-RB-001: Offline Reconnect Sync**
1. Detect connectivity restore event from frontend or service worker.
2. Load pending sync queue from local storage.
3. For each operation: validate, transform, and attempt upstream sync.
4. On conflict: apply resolution strategy and notify user.
5. Download missing cache partitions and tiles.
6. Update sync status and publish `sync.completed` event.

#### Dependencias

| Provee a | Requiere de |
|-----------|-------------|
| Todos los agentes frontend | INFR-003 (auth), orquestador y agentes de datos |
| Frontend | S3/MinIO, CDN |

#### Criterios de Éxito

| Métrica | Objetivo | Medición |
|---------|----------|----------|
| Ratio de acierto de caché | >80% | Cache metrics |
| Tasa de conflictos de sincronización | <5% | Sync logs |
| Disponibilidad de mapa offline | Regiones cacheadas | Frontend smoke tests |
| Tiempo de finalización de sync | <30s al reconectar | Timing logs |

#### Mitigación de Riesgos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Conflictos frecuentes | Datos inconsistentes | Merge manual; reglas claras de prioridad |
| Almacenamiento local insuficiente | Fallo de sync | Política de limpieza; compresión |
| Versiones de esquema divergentes | Errores de parseo | Migraciones versionadas; validación estricta |

---

### 3.16 Alert & Notification Agent

#### Agent Profile

| Field | Value |
|-------|-------|
| **ID** | INFR-002 |
| **Name** | Alert & Notification Agent |
| **Layer** | Infrastructure |
| **Autonomy** | High |
| **Tech Stack** | Node.js + NestJS, FCM/APNs, WebSockets, PostgreSQL |
| **Port** | 3016 |

#### Core Responsibilities

- Send push notifications via FCM (Android) and APNs (iOS)
- Deliver in-app alerts via WebSockets
- Manage alert escalation rules and throttling
- Track notification delivery and engagement
- Support alert templates and localization
- Handle user notification preferences
- Provide alert history and audit trail
- Integrate with SMS gateway for critical alerts

#### Sequential Activity Breakdown

**Phase 1 (Days 1-7): Push Delivery Foundation**
1. Initialize NestJS service with FCM and APNs clients.
2. Implement device registration and token management.
3. Build push notification template engine with localization.
4. Create notification preferences and topic subscription service.
5. Implement in-app alert storage and retrieval API.
6. Build WebSocket gateway for real-time in-app alerts.
7. Add structured logging and delivery metrics.

**Phase 2 (Days 8-14): Escalation and Analytics**
8. Implement alert escalation rules and cooldown timers.
9. Build throttling and deduplication for repeated alerts.
10. Create notification analytics: sent, delivered, opened, dismissed.
11. Implement SMS gateway integration for critical alerts.
12. Build alert history and audit trail API.
13. Add A/B testing support for message variants.
14. Integrate with SCIP and BUSL alert generation workflows.

**Phase 3 (Days 15-21): Hardening and Observability**
15. Integrate Kafka consumer for alert and notification events.
16. Build retry and fallback delivery pipelines.
17. Implement rate limiting per user and per channel.
18. Add monitoring, metrics, and error tracking.
19. Finalize documentation and runbooks.

#### Cronograma de Hitos

| Hito | Día | Entregable |
|------|-----|------------|
| M16.1 | 7 | Entrega de notificaciones push |
| M16.2 | 14 | Reglas de escalación y alertas en-app |
| M16.3 | 21 | Sistema completo de notificaciones con analíticas |

#### Documentación Técnica Requerida
- `docs/agents/infr-002/api-spec.yaml`
- `docs/agents/infr-002/data-dictionary.md`
- `docs/agents/infr-002/templates.md`
- `docs/agents/infr-002/escalation-rules.md`
- `docs/agents/infr-002/runbook-delivery-failure.md`

#### Runbooks Operativos
**INFR-RB-001: Critical Alert Escalation**
1. Receive alert event with severity and user context.
2. Evaluate escalation rules and cooldown windows.
3. Send push notification via FCM/APNs.
4. If no acknowledgement within threshold, send SMS fallback.
5. Log delivery outcome and publish `notification.delivery` event.
6. Update alert status and user notification history.

#### Dependencias

| Provee a | Requiere de |
|-----------|-------------|
| SCIP-004, BUSL-001, BUSL-002 | SCIP-004 (alerts), BUSL-001, BUSL-002 |
| Agentes downstream | PostgreSQL, FCM/APNs, SMS gateway |

#### Criterios de Éxito

| Métrica | Objetivo | Medición |
|---------|----------|----------|
| Tasa de entrega de notificaciones | >99% | Delivery logs |
| Latencia de entrega | <5s | Timestamp deltas |
| Tasa de aceptación del usuario | >60% | Opt-in metrics |
| Tiempo de respuesta API | <200ms | APM metrics |

#### Mitigación de Riesgos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Tokens de push expirados | Entrega fallida | Limpieza periódica; re-registro en login |
| Caída de FCM/APNs | Sin notificaciones | Cola de respaldo; reintentos; SMS crítico |
| Fatiga de notificaciones | Usuarios desactivan | Limite diario; clustering; preferencias granulares |

---

### 3.17 Security & Compliance Agent

#### Agent Profile

| Field | Value |
|-------|-------|
| **ID** | INFR-003 |
| **Name** | Security & Compliance Agent |
| **Layer** | Infrastructure |
| **Autonomy** | High |
| **Tech Stack** | Node.js + NestJS, Keycloak/Auth0, Vault, PostgreSQL |
| **Port** | 3017 |

#### Core Responsibilities

- Implement OAuth2/OIDC authentication flows
- Manage Role-Based Access Control (RBAC)
- Handle data encryption at rest and in transit
- Maintain comprehensive audit logs
- Ensure GDPR/PDPL compliance
- Manage API key lifecycle
- Implement rate limiting per client
- Support data anonymization and right-to-deletion

#### Sequential Activity Breakdown

**Phase 1 (Days 1-7): Authentication and RBAC Foundation**
1. Initialize NestJS security module with guards and decorators.
2. Integrate Keycloak or Auth0 OAuth2/OIDC provider.
3. Implement JWT validation, refresh flow, and logout.
4. Build role and permission catalog aligned with user profiles.
5. Implement RBAC enforcement at route and data-query level.
6. Create API key lifecycle management endpoints.
7. Add rate limiting per client and per route.

**Phase 2 (Days 8-14): Encryption, Audit, and Compliance**
8. Implement AES-256 encryption for sensitive data at rest.
9. Build TLS enforcement and certificate validation rules.
10. Create comprehensive audit logging for all protected operations.
11. Implement data anonymization and pseudonymization utilities.
12. Build right-to-deletion and data export workflows.
13. Add GDPR/PDPL compliance checks and retention policies.
14. Implement security scanning hooks and vulnerability reporting.

**Phase 3 (Days 15-21): Hardening and Governance**
15. Integrate security context into all agent request pipelines.
16. Build security dashboard for incidents and auth metrics.
17. Implement automated key rotation and secret scanning.
18. Add penetration testing support endpoints.
19. Finalize documentation, policies, and runbooks.

#### Cronograma de Hitos

| Hito | Día | Entregable |
|------|-----|------------|
| M17.1 | 7 | Integración OAuth2/OIDC y RBAC básico |
| M17.2 | 14 | Registro de auditoría y cifrado |
| M17.3 | 21 | Cumplimiento completo GDPR/PDPL |

#### Documentación Técnica Requerida
- `docs/agents/infr-003/api-spec.yaml`
- `docs/agents/infr-003/security-policies.md`
- `docs/agents/infr-003/rbac-matrix.md`
- `docs/agents/infr-003/audit-logging.md`
- `docs/agents/infr-003/runbook-incident-response.md`
- `docs/agents/infr-003/compliance-checklist.md`

#### Runbooks Operativos
**INFR-RB-001: Security Incident Response**
1. Detect anomaly via alerting or audit log review.
2. Capture affected services, users, and time window.
3. Rotate exposed credentials and revoke compromised sessions.
4. Notify INFR-002 to inform affected users if needed.
5. Preserve forensic logs and trace IDs.
6. Apply remediation and validate fix.
7. Update runbook and report to compliance owner.

#### Dependencias

| Provee a | Requiere de |
|-----------|-------------|
| Todos los agentes (auth, policies, audit) | Keycloak/Auth0, Vault, PostgreSQL |
| Infraestructura completa | TLS certificates, secrets management |

#### Criterios de Éxito

| Métrica | Objetivo | Medición |
|---------|----------|----------|
| Tasa de éxito de autenticación | >99.9% | Auth logs |
| Tiempo de validación de token | <10ms | APM metrics |
| Cobertura de registro de auditoría | 100% de operaciones | Audit log scans |
| Incidentes de seguridad críticos | 0 | Security dashboard |

#### Mitigación de Riesgos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Filtración de credenciales | Brecha de seguridad | Vault; rotación; escaneo de secretos |
| Configuración incorrecta de RBAC | Acceso indebido | Pruebas automatizadas; revisión por pares |
| Falta de trazabilidad | Incidentes sin resolver | Logs estructurados; retención larga; correlación |

---
## 4. Mapa de Dependencias entre Agentes

### 4.1 Matriz de Dependencias

| Agente | Depende de | Provee a |
|--------|------------|----------|
| ORCH-001 | INFR-003, Redis, Kafka | Todos los agentes |
| DINT-001 | APIs externas, Redis, PostgreSQL | SCIP-001, SCIP-003, BUSL-001, BUSL-002 |
| DINT-002 | Sentinel Hub, NASA Earthdata, S3/MinIO | SCIP-004, SCIP-005, INFR-001 |
| DINT-003 | ISRIC, USDA SDA, FAO, PostgreSQL/PostGIS | SCIP-002, SCIP-005, BUSL-001 |
| DINT-004 | USGS, PySWAT, S3/MinIO | SCIP-001, SCIP-005, BUSL-001 |
| DINT-005 | FAOSTAT, NASS, GIEWS, PostgreSQL | BUSL-002, BUSL-003 |
| SCIP-001 | DINT-001, DINT-004 | BUSL-001, INFR-002 |
| SCIP-002 | DINT-003, SCIP-005 | BUSL-001, INFR-002 |
| SCIP-003 | DINT-001, DINT-005 | BUSL-002, INFR-002 |
| SCIP-004 | DINT-002 | BUSL-001, INFR-002 |
| SCIP-005 | DINT-002, DINT-003, DINT-004 | BUSL-002, INFR-001 |
| BUSL-001 | SCIP-001, SCIP-002, SCIP-004, INFR-002 | Frontend |
| BUSL-002 | SCIP-003, SCIP-005, DINT-005 | Frontend gubernamental |
| BUSL-003 | DINT-005 | Frontend educativo |
| INFR-001 | ORCH-001, INFR-003 | Frontend móvil/web |
| INFR-002 | SCIP-004, BUSL-001, BUSL-002 | Usuarios finales |
| INFR-003 | Keycloak/Auth0, Vault | Todos los agentes |

### 4.2 Diagrama de Dependencias

```mermaid
graph TD
    ORCH[ORCH-001 Master Orchestrator] --> DINT1[DINT-001 Climate]
    ORCH --> DINT2[DINT-002 Satellite]
    ORCH --> DINT3[DINT-003 Soil]
    ORCH --> DINT4[DINT-004 Hydrology]
    ORCH --> DINT5[DINT-005 Statistics]
    ORCH --> SCIP1[SCIP-001 ET Engine]
    ORCH --> SCIP2[SCIP-002 Erosion]
    ORCH --> SCIP3[SCIP-003 Forecast]
    ORCH --> SCIP4[SCIP-004 Crop Health]
    ORCH --> SCIP5[SCIP-005 Planning]
    ORCH --> BUSL1[BUSL-001 Farmer]
    ORCH --> BUSL2[BUSL-002 Gov]
    ORCH --> BUSL3[BUSL-003 Knowledge]
    ORCH --> INFR1[INFR-001 Offline Sync]
    ORCH --> INFR2[INFR-002 Alerts]
    ORCH --> INFR3[INFR-003 Security]

    DINT1 --> SCIP1
    DINT1 --> SCIP3
    DINT4 --> SCIP1
    DINT2 --> SCIP4
    DINT2 --> SCIP5
    DINT3 --> SCIP2
    DINT3 --> SCIP5
    DINT5 --> BUSL2
    DINT5 --> BUSL3

    SCIP1 --> BUSL1
    SCIP2 --> BUSL1
    SCIP4 --> BUSL1
    SCIP3 --> BUSL2
    SCIP5 --> BUSL2
    SCIP4 --> INFR2

    INFR3 --> ORCH
    INFR1 --> BUSL1
    INFR2 --> BUSL1
    INFR2 --> BUSL2
```

### 4.3 Reglas de Acoplamiento

1. **Agentes de integración no llaman directamente a agentes de negocio:** Siempre publican eventos en Kafka.
2. **Agentes científicos no exponen lógica de UI:** Solo entregan datos procesados y modelos serializados.
3. **ORCH-001 es el único punto de entrada autorizado** para solicitudes externas complejas.
4. **INFR-003 protege todos los endpoints** y provee identidad a ORCH-001 y agentes internos.
5. **Los agentes frontend (BUSL) no acceden a fuentes externas directamente**, solo consumen agentes de integración y científicos.

## 5. Hoja de Ruta de Ejecución Secuencial

### 5.1 Visión General

La ejecución se organiza en 5 fases de 4 semanas cada una, totalizando 20 semanas. Cada fase entrega agentes funcionales y documentación lista para producción.

### 5.2 Fase 1: Fundación (Semanas 1-4)

| Semana | Enfoque | Entregables |
|--------|---------|-------------|
| 1 | ORCH-001 setup, Kafka, Redis | Esqueleto del orquestador, contratos Kafka iniciales |
| 2 | ORCH-001 core, INFR-003 auth | Enrutamiento, Saga, OAuth2/OIDC operativo |
| 3 | DINT-001 adapters | Pipeline climático con 4 fuentes |
| 4 | DINT-001 caching, DINT-003 | Capa de caché, datos de suelo integrados |

**Criterios de salida:**
- ORCH-001 enruta solicitudes simples a agentes dummy.
- INFR-003 provee login y RBAC básico.
- DINT-001 entrega datos climáticos normalizados.
- DINT-003 entrega propiedades de suelo por coordenada.

### 5.3 Fase 2: Inteligencia Científica (Semanas 5-10)

| Semana | Enfoque | Entregables |
|--------|---------|-------------|
| 5 | DINT-002, DINT-004 | Satélite e hidrología integrados |
| 6 | SCIP-001 | Motor de evapotranspiración FAO-56 |
| 7 | SCIP-002 | Modelado de erosión RUSLE |
| 8 | SCIP-003 | Pronósticos y escenarios climáticos |
| 9 | SCIP-004 | Monitoreo NDVI/NDWI |
| 10 | SCIP-005 | Planificación territorial y zonificación |

**Criterios de salida:**
- Todos los agentes científicos exponen API funcional.
- Los modelos core producen resultados validados.
- Kafka transporta eventos entre agentes sin pérdidas.

### 5.4 Fase 3: Lógica de Negocio (Semanas 11-16)

| Semana | Enfoque | Entregables |
|--------|---------|-------------|
| 11 | DINT-005 | Estadísticas agrícolas integradas |
| 12 | BUSL-001 | API orientada al agricultor |
| 13 | BUSL-002 | Dashboard y analítica gubernamental |
| 14 | BUSL-003 | Gestión de contenidos educativos |
| 15 | Testing de integración | Flujos cross-agente automatizados |
| 16 | Optimización de rendimiento | Caché, consultas, latencias |

**Criterios de salida:**
- Flujos de usuario extremo a extremo funcionan.
- Exportaciones PDF, CSV y Shapefile se generan correctamente.
- Rendimiento cumple objetivos de respuesta.

### 5.5 Fase 4: Infraestructura (Semanas 17-20)

| Semana | Enfoque | Entregables |
|--------|---------|-------------|
| 17 | INFR-001 | Capacidades offline y sync bidireccional |
| 18 | INFR-002 | Notificaciones push y reglas de escalación |
| 19 | INFR-003 hardening | Auditoría de seguridad y cifrado |
| 20 | Testing E2E | Pruebas extremo a extremo completas |

**Criterios de salida:**
- App móvil funciona offline y sincroniza al reconectar.
- Alertas llegan en <5s a dispositivos.
- Políticas de seguridad cumplen OWASP y normativa local.

### 5.6 Fase 5: Despliegue y Operación (Semanas 21-24)

| Semana | Enfoque | Entregables |
|--------|---------|-------------|
| 21 | Pruebas de carga | Benchmarks bajo 5,000 usuarios concurrentes |
| 22 | UAT | Corrección de bugs y ajustes con usuarios |
| 23 | Documentación completa | Runbooks, API docs, manuales |
| 24 | Despliegue en producción | Go-live y monitoreo en vivo |

**Criterios de salida:**
- Load tests cumplen objetivos de latencia y error rate.
- Usuarios piloto aprueban UAT con puntaje >= 4/5.
- Documentación lista para operación y mantenimiento.
- Sistema en producción con monitoreo y rollback plan.

---

## 6. Estándares de Documentación

### 6.1 Plantilla de Especificación API (OpenAPI 3.0)

Todo agente debe exponer un `openapi.yaml` con:
- Info: title, version, description, contact.
- Servers: URLs por ambiente.
- Security schemes: OAuth2/OIDC y API keys.
- Paths: endpoints agrupados por recurso.
- Schemas: modelos de request/response reutilizables.
- Examples: payloads reales para cada operación.
- Errors: esquemas de error estandarizados.

### 6.2 Plantilla de Diccionario de Datos

Todo agente con modelos de datos debe mantener:
- Tabla de entidades y campos.
- Tipos, restricciones y valores permitidos.
- Origen de la información: API externa, cálculo, usuario.
- Reglas de negocio asociadas a cada campo.
- Frecuencia de actualización y TTL de caché.

### 6.3 Plantilla de Runbook

Cada runbook debe incluir:
- Objetivo y alcance.
- Prerrequisitos: servicios, credenciales, accesos.
- Pasos numerados con comandos o acciones concretas.
- Puntos de verificación y validación.
- Escenarios de fallo y ramas de recuperación.
- Contactos de escalación y enlaces a monitoreo.

### 6.4 Plantilla de Esquema Kafka

Para cada evento:
- Topic, partition strategy, retention.
- Claves y valores en JSON Schema.
- Versionado y compatibilidad hacia atrás.
- Propiedades: timestamp, traceId, agentId, correlationId.
- Contrato de eventos esperados por consumidores.

### 6.5 Naming Conventions

- Agentes: `{LAYER}-{SEQ}` (ej: DINT-001, SCIP-004).
- Topics Kafka: `{agent}.{domain}.{action}` (ej: `climate.weather.updated`).
- Repositorios: `{agent-id}-service`.
- Variables de entorno: `AGENT_{AGENT_ID}_*`.
- Métricas Prometheus: prefijo `agent_{agent_id}_*`.

---

## 7. Protocolos de Comunicación entre Agentes

### 7.1 Taxonomía de Topics Kafka

| Prefijo | Uso | Ejemplo |
|---------|------|---------|
| `climate.weather.*` | Eventos climáticos | `climate.weather.updated` |
| `satellite.*` | Eventos satelitales | `satellite.image.downloaded` |
| `soil.*` | Eventos de suelo | `soil.properties.ready` |
| `hydrology.*` | Eventos hidrológicos | `hydrology.simulation.completed` |
| `stats.*` | Eventos de estadísticas | `stats.data.updated` |
| `irrigation.*` | Eventos de riego | `irrigation.advisory.ready` |
| `erosion.*` | Eventos de erosión | `erosion.assessment.completed` |
| `forecast.*` | Eventos de pronósticos | `forecast.seasonal.ready` |
| `crop.health.*` | Eventos de salud de cultivo | `crop.health.assessed` |
| `territorial.*` | Eventos de planificación | `territorial.plan.ready` |
| `farmer.*` | Eventos de asesoría | `farmer.advisory.ready` |
| `government.*` | Eventos gubernamentales | `government.dashboard.updated` |
| `knowledge.*` | Eventos de conocimiento | `knowledge.content.published` |
| `sync.*` | Eventos de sincronización | `sync.completed` |
| `notification.*` | Eventos de notificación | `notification.delivered` |
| `security.*` | Eventos de seguridad | `security.auth.failed` |

### 7.2 Formato de Mensaje Estándar

```json
{
  "eventId": "uuid",
  "timestamp": "2026-08-30T18:00:00Z",
  "agentId": "DINT-001",
  "traceId": "uuid",
  "correlationId": "uuid",
  "type": "climate.weather.updated",
  "version": "1.0",
  "payload": {},
  "meta": {
    "source": "nasa-power",
    "freshnessMinutes": 45,
    "records": 120
  }
}
```

### 7.3 Contratos REST entre Agentes

- ORCH-001 expone `/internal/v1/*` para llamadas síncronas internas.
- Cada agente expone `/health`, `/metrics`, `/internal/v1/*`.
- BUSL agents exponen `/public/v1/*` para frontends tras validar JWT.
- INFR-003 expone `/auth/*` y `/admin/security/*` con privilegios mínimos.
- Timeout recomendado entre agentes: 10s síncrono, 30s batch.

### 7.4 Flujos Principales

**Flujo de asesoría de riego:**
1. ORCH-001 recibe solicitud del usuario.
2. ORCH-001 consulta INFR-003 por sesión y permisos.
3. ORCH-001 envía eventos a DINT-001 y DINT-004.
4. DINT-001 responde con clima actual y pronóstico.
5. DINT-004 responde con disponibilidad hídrica.
6. SCIP-001 calcula ET y programa de riego.
7. BUSL-001 compila asesoría personalizada.
8. INFR-002 envía alerta si aplica.

**Flujo de monitoreo de cultivo:**
1. DINT-002 descarga nueva escena Sentinel-2.
2. SCIP-004 calcula NDVI/NDWI y detecta estrés.
3. Si hay alerta, SCIP-004 publica `crop.health.alert`.
4. INFR-002 recibe alerta y envía push/SMS.
5. BUSL-001 muestra estado actualizado en dashboard del agricultor.

---

## 8. Monitoreo y Observabilidad

### 8.1 Métricas por Agente (Prometheus)

| Agente | Métricas Core | Umbral Alerta |
|--------|---------------|---------------|
| ORCH-001 | routing_accuracy, saga_duration, circuit_breaker_state | routing_accuracy < 0.98 |
| DINT-001 | api_fetch_latency, cache_hit_ratio, data_quality_score | cache_hit_ratio < 0.85 |
| DINT-002 | download_success_rate, tile_generation_time, imagery_freshness_days | download_success_rate < 0.95 |
| DINT-003 | query_latency_seconds, cache_hit_ratio, classification_accuracy | query_latency_p95 > 5 |
| DINT-004 | usgs_fetch_latency, swat_runtime_seconds, flow_prediction_nse | swat_runtime > 1800 |
| DINT-005 | aggregation_duration_seconds, etl_error_rate, data_freshness_days | etl_error_rate > 0.01 |
| SCIP-001 | et_calculation_duration_seconds, irrigation_recommendation_accuracy | et_duration_p95 > 0.1 |
| SCIP-002 | rusle_runtime_seconds, risk_map_resolution_m, conservation_coverage | rusle_runtime > 120 |
| SCIP-003 | forecast_rmse_celsius, seasonal_roc, downscaling_resolution_km | forecast_rmse > 2.0 |
| SCIP-004 | ndvi_accuracy_delta, stress_detection_accuracy, alert_latency_hours | stress_accuracy < 0.8 |
| SCIP-005 | processing_time_per_watershed_seconds, flood_zone_accuracy | processing_time > 600 |
| BUSL-001 | advisory_relevance_score, report_generation_time_seconds, user_satisfaction | satisfaction < 4.0 |
| BUSL-002 | dashboard_load_time_seconds, export_generation_time_seconds | dashboard_load > 3.0 |
| BUSL-003 | search_latency_ms, content_count, api_availability | search_latency > 500 |
| INFR-001 | cache_hit_rate, sync_conflict_rate, sync_completion_time_seconds | sync_conflict_rate > 0.05 |
| INFR-002 | notification_delivery_rate, delivery_latency_seconds, user_opt_in_rate | delivery_rate < 0.99 |
| INFR-003 | auth_success_rate, token_validation_time_ms, audit_log_coverage | auth_success < 0.999 |

### 8.2 Estructura de Logs

- Formato: JSON estructurado.
- Campos obligatorios: timestamp, agentId, traceId, correlationId, level, message, error.
- Retención: 30 días en caliente, 1 año en frío.
- Correlación: traceId propagado en Kafka y REST.

### 8.3 Dashboards

- **Dashboard de Negocio:** usuarios, parcelas, suscripciones, consultas/hora.
- **Dashboard de Rendimiento:** latencia p95, CPU/RAM por pod, latencia PostgreSQL.
- **Dashboard de Errores:** tasa HTTP 5xx, excepciones en ELK, colas Kafka.
- **Dashboard de Seguridad:** intentos de login fallidos, rate limits, accesos anómalos.

### 8.4 Alertas

- **P0 Crítica:** errorRate > 5% por 2 minutos.
- **P1 Alta:** API response time > 2s por 3 minutos.
- **P2 Media:** cola Kafka con backlog > 10,000 mensajes.
- **P3 Baja:** uso de disco > 80% en nodo de almacenamiento.

### 8.5 Trazabilidad

- Cada solicitud genera un `traceId` en ORCH-001.
- El `traceId` se propaga por headers HTTP y mensajes Kafka.
- Los logs se consultan por `traceId` para debugging distribuido.
- Los runbooks incluyen comandos de consulta por `traceId`.

---

## 9. Apéndices

### Apéndice A: Stack Tecnológico por Capa

| Capa | Tecnología | Uso |
|------|------------|-----|
| Orquestación | Node.js + NestJS | ORCH-001, agentes de lógica e infra |
| Ciencia/Integración | Python + FastAPI | DINT-001 a DINT-005, SCIP-001 a SCIP-005 |
| Mensajería | Apache Kafka | Comunicación asíncrona entre agentes |
| Caché | Redis | Sesiones, caché L1, colas |
| Base de datos | PostgreSQL + PostGIS + TimescaleDB | Datos relacionales, espaciales y series temporales |
| Almacenamiento | S3 / MinIO | Imágenes, rasters, reportes |
| Orquestación contenedores | Docker + Kubernetes | Despliegue, escalado y salud |
| Autenticación | Keycloak / Auth0 | OAuth2/OIDC y RBAC |
| Frontend Web | React + TypeScript + Vite | App web y PWA |
| Frontend Móvil | React Native | App iOS/Android |
| Mapas | MapLibre GL JS / Native | Visualización offline y online |
| Logs y métricas | Winston, Prometheus, Grafana, ELK | Observabilidad |

### Apéndice B: Fuentes de Datos Externas

| Fuente | Agente Usuario | Datos | Límite / Consideración |
|--------|----------------|-------|------------------------|
| NASA POWER | DINT-001 | Clima histórico y pronóstico | Sin límite documentado |
| Open-Meteo | DINT-001 | Pronóstico horario/diario | 10,000 llamadas/día |
| Copernicus Sentinel Hub | DINT-002 | Sentinel-2 10m | Límite en plan gratuito |
| NASA Earthdata / MODIS | DINT-002 | NDVI, LST | Requiere cuenta Earthdata |
| ISRIC SoilGrids | DINT-003 | Propiedades de suelo global | Sin límite |
| USDA Soil Data Access | DINT-003 | Suelos EE.UU. SSURGO/STATSGO2 | Gratuito |
| FAO Hand-in-Hand | DINT-003, DINT-005 | Capas geoespaciales | Sin límite |
| USGS Water Services | DINT-004 | Caudal en tiempo real | Sin límite |
| FAOSTAT | DINT-005 | Producción y comercio | Sin límite |
| USDA NASS | DINT-005 | Datos agrícolas EE.UU. | Requiere clave API gratuita |
| FAO GIEWS | DINT-005 | Seguridad alimentaria | Sin límite |
| INAMEH | DINT-001 | Estaciones Venezuela | Sin API pública documentada |
| CIIFEN | DINT-001 | Boletines regionales | Disponibilidad variable |
| CMIP6 | SCIP-003 | Proyecciones climáticas | Volumen alto; usar subsetting |

### Apéndice C: Glosario

| Término | Definición |
|---------|------------|
| **Agente** | Microservicio autónomo con responsabilidades acotadas. |
| **Saga** | Patrón de transacción distribuida con compensaciones. |
| **RBAC** | Control de acceso basado en roles. |
| **CMIP6** | Proyecto de intercomparación de modelos climáticos fase 6. |
| **RUSLE** | Ecuación universal revisada de pérdida de suelo. |
| **FAO-56** | Método Penman-Monteith para evapotranspiración de referencia. |
| **Kafka Topic** | Canal de mensajes para comunicación entre agentes. |
| **NDVI** | Índice de vegetación por diferencia normalizada. |
| **NDWI** | Índice de agua por diferencia normalizada. |
| **SWAT** | Modelo de cuenca hidrológica y sedimentos. |
| **PostGIS** | Extensión espacial de PostgreSQL. |
| **TimescaleDB** | Extensión de PostgreSQL para series temporales. |
| **ET0** | Evapotranspiración de referencia. |
| **ETc** | Evapotranspiración del cultivo. |
| **Kc** | Coeficiente de cultivo por etapa fenológica. |

### Apéndice D: Cronograma Resumido por Agente

| Agente | Inicio | Fin | Duración |
|--------|--------|-----|----------|
| ORCH-001 | Semana 1 | Semana 3 | 3 semanas |
| INFR-003 | Semana 2 | Semana 4 | 3 semanas |
| DINT-001 | Semana 3 | Semana 5 | 3 semanas |
| DINT-003 | Semana 4 | Semana 6 | 3 semanas |
| DINT-002 | Semana 5 | Semana 7 | 3 semanas |
| DINT-004 | Semana 5 | Semana 7 | 3 semanas |
| SCIP-001 | Semana 6 | Semana 8 | 3 semanas |
| SCIP-002 | Semana 7 | Semana 9 | 3 semanas |
| SCIP-003 | Semana 8 | Semana 10 | 3 semanas |
| SCIP-004 | Semana 9 | Semana 11 | 3 semanas |
| SCIP-005 | Semana 10 | Semana 12 | 3 semanas |
| DINT-005 | Semana 11 | Semana 13 | 3 semanas |
| BUSL-001 | Semana 12 | Semana 14 | 3 semanas |
| BUSL-002 | Semana 13 | Semana 15 | 3 semanas |
| BUSL-003 | Semana 14 | Semana 16 | 3 semanas |
| INFR-001 | Semana 17 | Semana 19 | 3 semanas |
| INFR-002 | Semana 18 | Semana 20 | 3 semanas |
| INFR-003 | Semana 19 | Semana 21 | 3 semanas |

### Apéndice E: Lista de Verificación de Documentación por Agente

Cada agente debe completar antes de considerarse production-ready:

- [ ] Especificación OpenAPI actualizada y revisada.
- [ ] Diccionario de datos firmado por responsable de dominio.
- [ ] Al menos 2 runbooks operativos probados en staging.
- [ ] Esquemas Kafka documentados y registrados en Schema Registry.
- [ ] Métricas Prometheus expuestas y validadas.
- [ ] Pruebas de integración automatizadas en CI/CD.
- [ ] Revisión de seguridad por INFR-003.
- [ ] Plan de rollback documentado.
- [ ] Capacitación a equipo de operaciones completada.

---

*Documento generado: Agosto 2026*
*Versión: 2.0*
*Estado: Hoja de Ruta de Ejecución MVP*
*Próxima revisión: Inicio de Fase 1*
