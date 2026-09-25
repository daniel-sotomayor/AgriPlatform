# Multi-Agent System Architecture Document

## Agricultural Information Services Platform (SaaS)

**Document Version:** 1.0
**Date:** 2026-08-30
**Status:** Blueprint
**Author:** Architecture Team

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Architecture Overview](#2-architecture-overview)
3. [Complete Agent Catalog](#3-complete-agent-catalog)
   - [3.1 Orchestration Layer](#31-orchestration-layer)
   - [3.2 Data Integration Layer](#32-data-integration-layer)
   - [3.3 Scientific Processing Layer](#33-scientific-processing-layer)
   - [3.4 Business Logic Layer](#34-business-logic-layer)
   - [3.5 Infrastructure & Support Layer](#35-infrastructure--support-layer)
4. [Agent Communication Protocol](#4-agent-communication-protocol)
5. [Agent Collaboration Patterns](#5-agent-collaboration-patterns)
6. [Mapping to Existing Architecture](#6-mapping-to-existing-architecture)
7. [Implementation Roadmap](#7-implementation-roadmap)
8. [Appendices](#8-appendices)

---

## 1. Executive Summary

### Why Multi-Agent Architecture?

The agricultural information services platform operates in a domain characterized by **heterogeneous data sources**, **complex scientific computations**, **real-time environmental dynamics**, and **diverse stakeholder needs**. A monolithic or simple microservices approach fails to capture the domain's inherent complexity for the following reasons:

- **Data Heterogeneity:** The platform ingests satellite imagery, weather station data, soil databases, hydrological models, and government statistics — each with unique formats, update frequencies, and quality profiles. Specialized agents excel at normalizing domain-specific data streams.

- **Scientific Complexity:** Computations like FAO-56 evapotranspiration, RUSLE erosion modeling, and CMIP6 climate projections require domain expertise that cannot be centralized without creating bottlenecks. Dedicated agents encapsulate this expertise.

- **Stakeholder Diversity:** Farmers need actionable alerts; governments need policy intelligence; researchers need raw datasets. Agent specialization enables tailored outputs without coupling.

- **Scalability Requirements:** Satellite data processing demands GPU/CPU resources that differ from database query optimization. Independent agents enable fine-grained resource allocation.

- **Fault Isolation:** If the satellite ingestion pipeline fails, irrigation advisory generation should continue using cached data. Agent boundaries enforce resilience.

- **Event-Driven Nature:** Agriculture is driven by weather events, seasonal cycles, and crop phenology. Agents naturally align with an event-driven paradigm, reacting to triggers rather than polling.

This architecture deploys **17 autonomous agents** organized across **5 layers**, communicating through Apache Kafka events and REST APIs, mapped onto the existing NestJS (API Gateway) + Python FastAPI (Scientific Services) infrastructure.

---

## 2. Architecture Overview

### 2.1 Five-Layer Architecture with Agent Mapping



### 2.2 Layer Responsibilities

| Layer | Technology | Purpose | Agent Count |
|-------|-----------|---------|-------------|
| Orchestration | NestJS | Request routing, intent classification, response aggregation | 1 |
| Data Integration | FastAPI | External API ingestion, normalization, caching | 5 |
| Scientific Processing | FastAPI | Domain computations, model execution, spatial analysis | 5 |
| Business Logic | NestJS | User-facing logic, advisory generation, policy intelligence | 3 |
| Infrastructure | NestJS | Cross-cutting concerns: sync, alerts, security | 3 |

---

## 1. Executive Summary

### Why Multi-Agent Architecture?

The agricultural information services platform operates in a domain characterized by **heterogeneous data sources**, **complex scientific computations**, **real-time environmental dynamics**, and **diverse stakeholder needs**. A monolithic or simple microservices approach fails to capture the domain inherent complexity for the following reasons:

- **Data Heterogeneity:** The platform ingests satellite imagery, weather station data, soil databases, hydrological models, and government statistics.
- **Scientific Complexity:** Computations like FAO-56 evapotranspiration, RUSLE erosion modeling, and CMIP6 climate projections require domain expertise that cannot be centralized without creating bottlenecks.
- **Stakeholder Diversity:** Farmers need actionable alerts; governments need policy intelligence; researchers need raw datasets.
- **Scalability Requirements:** Satellite data processing demands GPU/CPU resources that differ from database query optimization.
- **Fault Isolation:** If the satellite ingestion pipeline fails, irrigation advisory generation should continue using cached data.
- **Event-Driven Nature:** Agriculture is driven by weather events, seasonal cycles, and crop phenology.

This architecture deploys **17 autonomous agents** organized across **5 layers**, communicating through Apache Kafka events and REST APIs.

---

## 2. Architecture Overview

### 2.1 Five-Layer Architecture with Agent Mapping



### 2.2 Layer Responsibilities

| Layer | Technology | Purpose | Agent Count |
|-------|-----------|---------|-------------|
| Orchestration | NestJS | Request routing, intent classification, response aggregation | 1 |
| Data Integration | FastAPI | External API ingestion, normalization, caching | 5 |
| Scientific Processing | FastAPI | Domain computations, model execution, spatial analysis | 5 |
| Business Logic | NestJS | User-facing logic, advisory generation, policy intelligence | 3 |
| Infrastructure | NestJS | Cross-cutting concerns: sync, alerts, security | 3 |

---

## 3. Complete Agent Catalog

### 3.1 Orchestration Layer

---

#### AGENT-001: Master Orchestrator Agent

| Field | Specification |
|-------|---------------|
| **Agent ID** | AGENT-001 |
| **Name** | Master Orchestrator Agent |
| **Layer** | Orchestration |
| **Runtime** | NestJS (Node.js) |

**Unique Role:**
Serves as the single entry point for all user requests, classifying intent, decomposing complex queries into sub-tasks, dispatching to appropriate agents, and aggregating responses into coherent outputs.

**Core Responsibilities:**
- Parse incoming requests from web, mobile, and desktop clients
- Classify user intent (e.g., irrigation advice vs. soil analysis vs. weather forecast)
- Decompose multi-domain queries into parallel or sequential sub-tasks
- Route sub-tasks to appropriate domain agents via Kafka or REST
- Aggregate partial responses into unified, context-aware outputs
- Manage request context and session state across agent interactions
- Implement fallback strategies when downstream agents are unavailable
- Enforce rate limiting and request prioritization per user profile
- Log all orchestration decisions for auditability and debugging

**Specialized Skills:**
- Natural Language Processing (intent classification via fine-tuned LLM)
- GraphQL Federation (schema stitching for unified API)
- Apache Kafka Producer/Consumer (event dispatch and response collection)
- Redis (session state management, request deduplication)
- Circuit Breaker pattern (resilience against agent failures)
- Request tracing (OpenTelemetry integration)

**Knowledge Bases:**
- User profile database (farmer type, location, crops, preferences)
- Agent registry (capability catalog, health status, latency metrics)
- Query pattern library (common multi-step query templates)
- API contract specifications for all downstream agents

**Communication Protocol:**

| Direction | Mechanism | Details |
|-----------|-----------|---------|
| Inbound | REST/GraphQL | Receives client requests via NestJS controllers |
| Outbound (async) | Kafka Producer | Publishes tasks to orchestrator.tasks.{domain} topics |
| Outbound (sync) | REST Client | Direct calls for latency-critical sub-tasks |
| Inbound (response) | Kafka Consumer | Listens on orchestrator.responses for agent replies |
| State | Redis | Stores request context with TTL-based expiration |

**Autonomy Level:** Supervised — operates autonomously for known query patterns; escalates ambiguous intents to human operators via the Alert Agent.

**Collaborator Agents:**
- All agents (as dispatcher)
- AGENT-016 (Alert and Notification) — for escalation events
- AGENT-017 (Security and Compliance) — for auth context propagation

---

### 3.2 Data Integration Layer

---

#### AGENT-002: Climate and Weather Integration Agent

| Field | Specification |
|-------|---------------|
| **Agent ID** | AGENT-002 |
| **Name** | Climate and Weather Integration Agent |
| **Layer** | Data Integration |
| **Runtime** | Python/FastAPI |

**Unique Role:**
Ingests, normalizes, and caches meteorological data from multiple global and regional weather services, providing a unified climate data interface for all downstream agents.

**Core Responsibilities:**
- Fetch real-time weather data from Open-Meteo API (hourly/daily forecasts)
- Retrieve historical climate data from NASA POWER (solar radiation, temperature, humidity)
- Ingest regional weather station data from INAMEH (Venezuelan meteorological service)
- Normalize heterogeneous weather formats into canonical schema (WMO standards)
- Implement spatial interpolation for gaps between weather stations
- Cache frequently accessed weather data with intelligent TTL based on forecast horizon
- Detect and flag anomalous weather readings (quality control)
- Publish weather update events to Kafka for real-time consumers
- Maintain data provenance metadata for traceability

**Specialized Skills:**
- Open-Meteo API client (async HTTP with retry logic)
- NASA POWER API integration (NetCDF/CSV parsing)
- Xarray (multi-dimensional climate data manipulation)
- Meteostat library (weather station data)
- Pandas (time series normalization)
- Redis (weather data caching with geospatial keys)
- Apache Kafka Producer (weather event publishing)

**Knowledge Bases:**
- Open-Meteo API documentation and rate limits
- NASA POWER parameter catalog (ALLSKY_SFC_SW_DWN, T2M, RH2M, etc.)
- INAMEH station metadata and data formats
- WMO meteorological data standards
- Spatial interpolation methods (IDW, Kriging)
- Regional climate patterns and seasonal norms

**Communication Protocol:**

| Direction | Mechanism | Details |
|-----------|-----------|---------|
| Inbound | Kafka Consumer | Listens on data.weather.request for data requests |
| Outbound (data) | Kafka Producer | Publishes to data.weather.current, data.weather.forecast, data.weather.historical |
| Outbound (sync) | REST | FastAPI endpoints for direct queries: /api/v1/weather/current, /api/v1/weather/forecast |
| Cache | Redis | Stores weather data keyed by weather:{lat}:{lon}:{date} |
| Storage | PostgreSQL | Persists historical weather for analytics |

**Autonomy Level:** Fully autonomous — operates on scheduled intervals and event triggers without human intervention.

**Collaborator Agents:**
- AGENT-001 (Orchestrator) — receives data requests
- AGENT-007 (Evapotranspiration Engine) — consumes weather inputs
- AGENT-009 (Climate Forecasting) — consumes historical climate data
- AGENT-016 (Alert and Notification) — triggers weather alerts

---

#### AGENT-003: Satellite and Remote Sensing Agent

| Field | Specification |
|-------|---------------|
| **Agent ID** | AGENT-003 |
| **Name** | Satellite and Remote Sensing Agent |
| **Layer** | Data Integration |
| **Runtime** | Python/FastAPI |

**Unique Role:**
Manages the acquisition, preprocessing, and distribution of satellite imagery and derived geospatial products from Sentinel Hub and other Earth observation sources.

**Core Responsibilities:**
- Query and download Sentinel-2 imagery via Sentinel Hub API (OAuth2 authentication)
- Retrieve Landsat collections from USGS EarthExplorer as supplementary source
- Preprocess raw imagery: atmospheric correction, cloud masking, band alignment
- Generate cloud-free composites for user-defined areas of interest (AOIs)
- Calculate spectral indices (NDVI, NDWI, SAVI, EVI) from raw bands
- Store processed imagery in MinIO object storage with STAC metadata
- Maintain a SpatioTemporal Asset Catalog (STAC) for discoverability
- Publish new imagery availability events to Kafka
- Manage download quotas and prioritize requests based on crop calendar urgency

**Specialized Skills:**
- Sentinel Hub Python SDK (sentinelhub-py, OGC WMS/WCS requests)
- Rasterio (raster I/O and transformation)
- Xarray + Dask (large-scale raster processing)
- STAC (SpatioTemporal Asset Catalog) specification
- Cloud masking algorithms (SCL band, FMask)
- MinIO Python SDK (object storage)
- Apache Kafka Producer (imagery events)

**Knowledge Bases:**
- Sentinel-2 band specifications (B02, B03, B04, B05, B06, B07, B08, B8A, B11, B12)
- Spectral index formulas (NDVI = (NIR-Red)/(NIR+Red), NDWI = (NIR-SWIR)/(NIR+SWIR))
- Sentinel Hub rate limits and subscription tiers
- Cloud cover thresholds for agricultural analysis
- Regional crop calendars for acquisition planning

**Communication Protocol:**

| Direction | Mechanism | Details |
|-----------|-----------|---------|
| Inbound | Kafka Consumer | Listens on data.satellite.request for imagery requests |
| Outbound (data) | Kafka Producer | Publishes to data.satellite.imagery.new, data.satellite.index.updated |
| Outbound (sync) | REST | FastAPI endpoints: /api/v1/satellite/search, /api/v1/satellite/download |
| Storage | MinIO | Stores GeoTIFFs with STAC metadata |
| Catalog | PostgreSQL | STAC catalog entries with spatial indexing |

**Autonomy Level:** Fully autonomous — scheduled acquisition runs independently; on-demand requests triggered by events.

**Collaborator Agents:**
- AGENT-001 (Orchestrator) — receives imagery requests
- AGENT-008 (Crop Health Monitoring) — consumes NDVI/NDWI products
- AGENT-011 (Territorial Planning) — consumes land cover imagery
- AGENT-016 (Alert and Notification) — triggers imagery availability alerts

---

#### AGENT-004: Soil Intelligence Agent

| Field | Specification |
|-------|---------------|
| **Agent ID** | AGENT-004 |
| **Name** | Soil Intelligence Agent |
| **Layer** | Data Integration |
| **Runtime** | Python/FastAPI |

**Unique Role:**
Provides comprehensive soil property data by integrating global soil databases with local sampling data, enabling spatial soil analysis for agricultural decision-making.

**Core Responsibilities:**
- Query SoilGrids 2.0 API for global soil property predictions (pH, organic carbon, texture, CEC)
- Ingest and manage local soil sampling data from field surveys
- Perform spatial interpolation of point soil samples using geostatistics
- Generate soil property raster layers at multiple depths (0-5cm, 5-15cm, 15-30cm, etc.)
- Classify soils according to USDA and FAO taxonomies
- Calculate derived soil indicators (water holding capacity, infiltration rate)
- Maintain a versioned soil database with update history
- Publish soil data update events to Kafka

**Specialized Skills:**
- SoilGrids REST API client (ISRIC Web Services)
- GeoPandas (vector soil data manipulation)
- Rasterio (raster soil property layers)
- PyKrige (Kriging interpolation)
- Shapely (geometry operations for soil polygons)
- PostGIS (spatial queries and storage)
- Pandas (tabular soil sample data)

**Knowledge Bases:**
- SoilGrids property catalog (sand, silt, clay, SOC, pH, CEC, etc.)
- USDA Soil Taxonomy classification system
- FAO WRB (World Reference Base) classification
- Soil-water retention curves (van Genuchten parameters)
- Geostatistical interpolation methods
- Regional soil survey standards and sampling protocols

**Communication Protocol:**

| Direction | Mechanism | Details |
|-----------|-----------|---------|
| Inbound | Kafka Consumer | Listens on data.soil.request for soil data queries |
| Outbound (data) | Kafka Producer | Publishes to data.soil.properties.updated, data.soil.samples.new |
| Outbound (sync) | REST | FastAPI endpoints: /api/v1/soil/properties, /api/v1/soil/samples |
| Storage | PostGIS | Spatial soil data with geometry columns |
| Cache | Redis | Cached SoilGrids responses keyed by bounding box |

**Autonomy Level:** Fully autonomous — responds to data requests and scheduled updates without human intervention.

**Collaborator Agents:**
- AGENT-001 (Orchestrator) — receives soil queries
- AGENT-007 (Evapotranspiration Engine) — consumes soil water holding capacity
- AGENT-009 (Soil Erosion) — consumes soil erodibility factors (K-factor)
- AGENT-011 (Territorial Planning) — consumes soil suitability data

---

#### AGENT-005: Hydrological and Water Resources Agent

| Field | Specification |
|-------|---------------|
| **Agent ID** | AGENT-005 |
| **Name** | Hydrological and Water Resources Agent |
| **Layer** | Data Integration |
| **Runtime** | Python/FastAPI |

**Unique Role:**
Integrates hydrological data from multiple sources including river discharge, reservoir levels, groundwater monitoring, and precipitation-runoff models to provide a unified water resources picture.

**Core Responsibilities:**
- Fetch river discharge data from national hydrological services (INAMEH, USGS NWIS)
- Retrieve reservoir and dam level data from regional water authorities
- Ingest groundwater level monitoring data from well networks
- Query precipitation data for hydrological modeling inputs
- Calculate water balance components (runoff, infiltration, evapotranspiration)
- Maintain watershed and river network topology data
- Generate hydrological status reports for river basins
- Publish water resource status events to Kafka

**Specialized Skills:**
- USGS NWIS API client (waterdata.usgs.gov)
- INAMEH hydrological data integration
- HydroSHEDS dataset (river network topology)
- Xarray (hydrological time series)
- GeoPandas (watershed boundary operations)
- PostGIS (hydrological network storage)
- Pandas (time series analysis)

**Knowledge Bases:**
- USGS NWIS parameter codes (discharge, stage, groundwater)
- INAMEH station network and data formats
- HydroSHEDS river network attributes
- Water balance equations (P = R + ET + dS)
- Regional watershed delineations
- Reservoir operation rules and storage curves

**Communication Protocol:**

| Direction | Mechanism | Details |
|-----------|-----------|---------|
| Inbound | Kafka Consumer | Listens on data.hydrology.request for water data queries |
| Outbound (data) | Kafka Producer | Publishes to data.hydrology.discharge.updated, data.hydrology.status |
| Outbound (sync) | REST | FastAPI endpoints: /api/v1/hydrology/discharge, /api/v1/hydrology/watershed |
| Storage | PostGIS | Hydrological networks and station locations |
| Time Series | TimescaleDB | Discharge and level time series |

**Autonomy Level:** Fully autonomous — scheduled data pulls and event-driven updates.

**Collaborator Agents:**
- AGENT-001 (Orchestrator) — receives hydrology queries
- AGENT-007 (Evapotranspiration Engine) — consumes water availability data
- AGENT-009 (Climate Forecasting) — consumes hydrological baseline data
- AGENT-011 (Territorial Planning) — consumes watershed data

---

#### AGENT-006: Agricultural Statistics Agent

| Field | Specification |
|-------|---------------|
| **Agent ID** | AGENT-006 |
| **Name** | Agricultural Statistics Agent |
| **Layer** | Data Integration |
| **Runtime** | Python/FastAPI |

**Unique Role:**
Aggregates agricultural production statistics, crop area data, yield records, and market information from FAO, national ministries, and regional agricultural databases.

**Core Responsibilities:**
- Query FAO STAT API for global and national crop production statistics
- Ingest national agricultural census data and crop area reports
- Collect commodity price data from agricultural markets
- Maintain crop yield databases by region and season
- Calculate derived statistics (yield trends, area changes, productivity indices)
- Generate agricultural production dashboards data
- Publish statistics update events to Kafka
- Provide benchmarking data for farmer advisory comparisons

**Specialized Skills:**
- FAO STAT API client (REST JSON endpoints)
- Pandas (statistical aggregation and trend analysis)
- NumPy (numerical computations)
- PostgreSQL (structured statistics storage)
- Apache Kafka Producer (statistics events)
- CSV/Excel parsing for government data imports

**Knowledge Bases:**
- FAO STAT data structure (crops, livestock, trade, prices)
- National agricultural survey methodologies
- Crop classification systems (FAO crop codes)
- Regional agricultural calendars
- Commodity price indices and market structures
- Yield gap analysis methodologies

**Communication Protocol:**

| Direction | Mechanism | Details |
|-----------|-----------|---------|
| Inbound | Kafka Consumer | Listens on data.agristats.request for statistics queries |
| Outbound (data) | Kafka Producer | Publishes to data.agristats.updated, data.agristats.benchmark |
| Outbound (sync) | REST | FastAPI endpoints: /api/v1/stats/production, /api/v1/stats/prices |
| Storage | PostgreSQL | Structured statistics tables |
| Cache | Redis | Cached statistics with daily TTL |

**Autonomy Level:** Fully autonomous — scheduled data imports and on-demand queries.

**Collaborator Agents:**
- AGENT-001 (Orchestrator) — receives statistics queries
- AGENT-012 (Farmer Advisory) — consumes benchmark data
- AGENT-013 (Government Intelligence) — consumes production statistics
- AGENT-014 (Knowledge and Training) — consumes educational statistics

---

### 3.3 Scientific Processing Layer

---

#### AGENT-007: Evapotranspiration and Irrigation Engine Agent

| Field | Specification |
|-------|---------------|
| **Agent ID** | AGENT-007 |
| **Name** | Evapotranspiration and Irrigation Engine Agent |
| **Layer** | Scientific Processing |
| **Runtime** | Python/FastAPI |

**Unique Role:**
Computes crop evapotranspiration using the FAO-56 dual crop coefficient method and generates precision irrigation recommendations based on soil moisture balance and crop growth stage.

**Core Responsibilities:**
- Implement FAO-56 Penman-Monteith equation for reference evapotranspiration (ET0)
- Calculate crop evapotranspiration (ETc) using dual crop coefficient approach (Kcb x Ke)
- Compute soil water balance using the FAO-56 soil water balance model
- Generate irrigation scheduling recommendations (timing, depth, frequency)
- Calculate crop water productivity and water use efficiency metrics
- Model soil moisture depletion under different irrigation scenarios
- Account for effective rainfall in irrigation demand calculations
- Publish irrigation advisory events to Kafka

**Specialized Skills:**
- FAO-56 implementation (PyETO, ETo calculators)
- NumPy/SciPy (numerical computations)
- Pandas (time series water balance)
- Xarray (spatial ET calculations)
- Rasterio (spatial irrigation mapping)
- Crop coefficient databases (FAO-56 Table 11, 12)
- Soil water retention modeling (van Genuchten)

**Knowledge Bases:**
- FAO-56 Penman-Monteith equation: ET0 = [0.408*Delta*(Rn-G) + gamma*(900/(T+273))*u2*(es-ea)] / [Delta+gamma*(1+0.34*u2)]
- Dual crop coefficient method: ETc = (Kcb + Ke) x ET0
- Crop growth stages and Kcb values (initial, development, mid-season, late)
- Soil water depletion thresholds (p factor, MAD - Management Allowed Depletion)
- Irrigation system efficiencies (drip: 90%, sprinkler: 75%, surface: 60%)
- Regional crop calendars and growing degree days

**Communication Protocol:**

| Direction | Mechanism | Details |
|-----------|-----------|---------|
| Inbound | Kafka Consumer | Listens on science.et.request for ET computation requests |
| Inbound (data) | Kafka Consumer | Consumes from data.weather.current, data.soil.properties.updated |
| Outbound (data) | Kafka Producer | Publishes to science.et.computed, science.irrigation.advisory |
| Outbound (sync) | REST | FastAPI endpoints: /api/v1/et/compute, /api/v1/irrigation/schedule |
| Storage | TimescaleDB | ET time series per field |
| Cache | Redis | Cached ET0 values keyed by location and date |

**Autonomy Level:** Fully autonomous — computations triggered by data availability events.

**Collaborator Agents:**
- AGENT-002 (Climate and Weather) — consumes weather inputs
- AGENT-004 (Soil Intelligence) — consumes soil hydraulic properties
- AGENT-005 (Hydrological) — consumes water availability data
- AGENT-012 (Farmer Advisory) — provides irrigation recommendations

---

#### AGENT-008: Soil Erosion and Conservation Agent

| Field | Specification |
|-------|---------------|
| **Agent ID** | AGENT-008 |
| **Name** | Soil Erosion and Conservation Agent |
| **Layer** | Scientific Processing |
| **Runtime** | Python/FastAPI |

**Unique Role:**
Quantifies soil erosion risk using the RUSLE model and designs conservation plans with spatial optimization for terracing, contour farming, and cover crop strategies.

**Core Responsibilities:**
- Implement RUSLE equation: A = R * K * LS * C * P
- Compute rainfall erosivity factor (R) from precipitation data
- Calculate soil erodibility factor (K) from soil texture and organic matter
- Derive slope length-steepness factor (LS) from DEM analysis
- Determine cover-management factor (C) from land use and crop type
- Compute support practice factor (P) from conservation practices
- Generate erosion risk maps at field and watershed scales
- Design optimal conservation practice configurations
- Model erosion reduction scenarios for different interventions
- Publish erosion risk events to Kafka

**Specialized Skills:**
- RUSLE/RUSLE2 implementation
- GDAL/OGR (DEM processing, slope analysis)
- GeoPandas (spatial erosion mapping)
- Rasterio (factor raster calculations)
- WhiteboxTools (terrain analysis)
- Scipy.optimize (conservation practice optimization)
- PostGIS (spatial erosion data storage)

**Knowledge Bases:**
- RUSLE factor equations and lookup tables
- USLE/RUSLE factor computation methods (R, K, LS, C, P)
- DEM-based slope analysis algorithms
- Conservation practice effectiveness data
- Soil loss tolerance values (T values)
- Regional rainfall intensity-duration-frequency curves
- Cover crop impact on C-factor

**Communication Protocol:**

| Direction | Mechanism | Details |
|-----------|-----------|---------|
| Inbound | Kafka Consumer | Listens on science.erosion.request for erosion analysis requests |
| Inbound (data) | Kafka Consumer | Consumes from data.soil.properties.updated, data.weather.historical, data.satellite.imagery.new |
| Outbound (data) | Kafka Producer | Publishes to science.erosion.risk, science.conservation.plan |
| Outbound (sync) | REST | FastAPI endpoints: /api/v1/erosion/assess, /api/v1/conservation/plan |
| Storage | PostGIS | Erosion risk polygons and conservation plan geometries |
| Raster Storage | MinIO | Erosion risk rasters (GeoTIFF) |

**Autonomy Level:** Fully autonomous — triggered by land use change events or scheduled assessments.

**Collaborator Agents:**
- AGENT-002 (Climate and Weather) — consumes rainfall data for R-factor
- AGENT-004 (Soil Intelligence) — consumes soil properties for K-factor
- AGENT-003 (Satellite) — consumes land cover for C-factor
- AGENT-011 (Territorial Planning) — consumes erosion risk maps
- AGENT-013 (Government Intelligence) — provides conservation policy data

---

#### AGENT-009: Climate Forecasting and Scenario Agent

| Field | Specification |
|-------|---------------|
| **Agent ID** | AGENT-009 |
| **Name** | Climate Forecasting and Scenario Agent |
| **Layer** | Scientific Processing |
| **Runtime** | Python/FastAPI |

**Unique Role:**
Generates seasonal climate forecasts and long-term climate change projections using CMIP6 model outputs and statistical downscaling techniques for agricultural planning.

**Core Responsibilities:**
- Process CMIP6 climate model outputs for temperature and precipitation projections
- Apply statistical downscaling (bias correction, spatial disaggregation)
- Generate seasonal forecasts using ensemble methods
- Compute agroclimatic indices (growing degree days, frost days, dry spells)
- Model climate change impacts on crop suitability zones
- Generate climate scenario narratives (SSP1-2.6, SSP2-4.5, SSP5-8.5)
- Calculate probability distributions for extreme weather events
- Publish climate forecast events to Kafka

**Specialized Skills:**
- Xarray + Dask (CMIP6 NetCDF processing)
- CDO/NCO (climate data operators)
- Scikit-learn (statistical downscaling models)
- PySD (system dynamics for climate impacts)
- Cartopy (climate map visualization)
- Pandas (time series analysis)
- NumPy (ensemble statistics)

**Knowledge Bases:**
- CMIP6 model ensemble specifications
- SSP (Shared Socioeconomic Pathway) scenarios
- Statistical downscaling methods (Delta, Quantile Mapping)
- Agroclimatic indices definitions (GDD, ETR, SPI, SPEI)
- Crop suitability models (EcoCrop, MaxEnt)
- Regional climate change projections
- Ensemble forecast verification metrics

**Communication Protocol:**

| Direction | Mechanism | Details |
|-----------|-----------|---------|
| Inbound | Kafka Consumer | Listens on science.climate.request for forecast requests |
| Inbound (data) | Kafka Consumer | Consumes from data.weather.historical |
| Outbound (data) | Kafka Producer | Publishes to science.climate.forecast, science.climate.scenario |
| Outbound (sync) | REST | FastAPI endpoints: /api/v1/climate/forecast, /api/v1/climate/scenario |
| Storage | MinIO | CMIP6 subset NetCDF files |
| Metadata | PostgreSQL | Forecast metadata and verification scores |

**Autonomy Level:** Fully autonomous — scheduled forecast generation and scenario updates.

**Collaborator Agents:**
- AGENT-002 (Climate and Weather) — consumes historical climate data
- AGENT-007 (Evapotranspiration) — provides ET projections under scenarios
- AGENT-011 (Territorial Planning) — consumes suitability projections
- AGENT-013 (Government Intelligence) — provides policy scenario data

---

#### AGENT-010: Crop Health Monitoring Agent

| Field | Specification |
|-------|---------------|
| **Agent ID** | AGENT-010 |
| **Name** | Crop Health Monitoring Agent |
| **Layer** | Scientific Processing |
| **Runtime** | Python/FastAPI |

**Unique Role:**
Analyzes vegetation indices derived from satellite imagery to detect crop stress, estimate biomass, identify pest/disease risk, and monitor phenological development.

**Core Responsibilities:**
- Compute vegetation indices (NDVI, NDWI, SAVI, EVI, NDRE) from satellite data
- Generate temporal vegetation profiles for crop health tracking
- Detect anomalies in vegetation development (stress detection)
- Estimate Leaf Area Index (LAI) from spectral indices
- Calculate Fraction of Absorbed Photosynthetically Active Radiation (fAPAR)
- Identify potential pest/disease risk zones using vegetation anomaly patterns
- Track crop phenological stages from NDVI time series
- Generate crop condition assessment reports
- Publish crop health events to Kafka

**Specialized Skills:**
- Rasterio (vegetation index computation)
- Xarray + Dask (temporal index analysis)
- Scikit-learn (anomaly detection, clustering)
- Scipy (signal processing for phenology)
- Phenology curve fitting (double logistic, Savitzky-Golay)
- GeoPandas (spatial crop health mapping)
- Matplotlib/Plotly (visualization generation)

**Knowledge Bases:**
- Vegetation index formulas and interpretation thresholds
- Crop-specific NDVI temporal profiles
- Phenological stage detection algorithms
- Stress detection thresholds by crop type
- Pest/disease spectral signatures
- LAI estimation models (NDVI-LAI relationships)
- Regional crop type maps and calendars

**Communication Protocol:**

| Direction | Mechanism | Details |
|-----------|-----------|---------|
| Inbound | Kafka Consumer | Listens on science.crophealth.request for analysis requests |
| Inbound (data) | Kafka Consumer | Consumes from data.satellite.imagery.new, data.satellite.index.updated |
| Outbound (data) | Kafka Producer | Publishes to science.crophealth.assessment, science.crophealth.alert |
| Outbound (sync) | REST | FastAPI endpoints: /api/v1/crophealth/indices, /api/v1/crophealth/assess |
| Storage | PostGIS | Crop health assessment polygons |
| Time Series | TimescaleDB | NDVI temporal profiles per field |

**Autonomy Level:** Fully autonomous — triggered by new satellite imagery availability.

**Collaborator Agents:**
- AGENT-003 (Satellite) — consumes raw imagery and indices
- AGENT-002 (Climate and Weather) — consumes weather for stress context
- AGENT-012 (Farmer Advisory) — provides crop health insights
- AGENT-016 (Alert and Notification) — triggers crop stress alerts

---

#### AGENT-011: Territorial Planning Agent

| Field | Specification |
|-------|---------------|
| **Agent ID** | AGENT-011 |
| **Name** | Territorial Planning Agent |
| **Layer** | Scientific Processing |
| **Runtime** | Python/FastAPI |

**Unique Role:**
Performs spatial multi-criteria analysis for agricultural land use planning, zoning, and infrastructure optimization using GIS operations and suitability modeling.

**Core Responsibilities:**
- Perform land suitability analysis using multi-criteria evaluation (MCE)
- Generate agricultural capability classifications (land capability classes)
- Model optimal crop allocation using spatial optimization algorithms
- Analyze land use change patterns from temporal satellite imagery
- Design irrigation district boundaries and water distribution networks
- Calculate proximity analysis for market access and infrastructure
- Generate territorial planning scenarios and impact assessments
- Publish planning analysis events to Kafka

**Specialized Skills:**
- GeoPandas (spatial analysis and overlay operations)
- Rasterio (suitability raster generation)
- NetworkX (infrastructure network analysis)
- PySAL (spatial statistics and clustering)
- OSMnx (OpenStreetMap network analysis)
- Scikit-learn (suitability classification)
- PostGIS (spatial queries and storage)

**Knowledge Bases:**
- Multi-criteria evaluation (MCE) methodologies
- FAO Framework for Land Evaluation
- Land capability classification system (I-VIII)
- Spatial optimization algorithms (location-allocation)
- Agricultural zoning regulations
- Infrastructure planning standards
- Land use change detection methods

**Communication Protocol:**

| Direction | Mechanism | Details |
|-----------|-----------|---------|
| Inbound | Kafka Consumer | Listens on science.planning.request for planning queries |
| Inbound (data) | Kafka Consumer | Consumes from data.soil.properties.updated, science.erosion.risk, science.climate.scenario |
| Outbound (data) | Kafka Producer | Publishes to science.planning.suitability, science.planning.scenario |
| Outbound (sync) | REST | FastAPI endpoints: /api/v1/planning/suitability, /api/v1/planning/zoning |
| Storage | PostGIS | Planning zones and suitability polygons |
| Raster Storage | MinIO | Suitability rasters (GeoTIFF) |

**Autonomy Level:** Collaborative — requires government agent input for policy constraints; autonomous for technical analysis.

**Collaborator Agents:**
- AGENT-004 (Soil Intelligence) — consumes soil suitability data
- AGENT-008 (Soil Erosion) — consumes erosion risk maps
- AGENT-009 (Climate Forecasting) — consumes climate scenarios
- AGENT-013 (Government Intelligence) — provides policy constraints
- AGENT-003 (Satellite) — consumes land use/land cover data

---

### 3.4 Business Logic Layer

---

#### AGENT-012: Farmer Advisory Agent

| Field | Specification |
|-------|---------------|
| **Agent ID** | AGENT-012 |
| **Name** | Farmer Advisory Agent |
| **Layer** | Business Logic |
| **Runtime** | NestJS (Node.js) |

**Unique Role:**
Synthesizes scientific outputs from multiple domain agents into actionable, personalized agricultural advice tailored to each farmer specific context, crop type, and risk profile.

**Core Responsibilities:**
- Aggregate irrigation schedules, crop health alerts, and weather advisories
- Personalize recommendations based on farmer profile (farm size, crops, location)
- Generate multi-channel advisory messages (push notifications, SMS, in-app)
- Translate scientific metrics into farmer-friendly language
- Prioritize advisories by urgency and potential impact
- Track advisory delivery and farmer acknowledgment
- Learn from farmer feedback to improve recommendation relevance
- Generate seasonal planning guides (planting windows, input timing)
- Coordinate with Knowledge Agent for training content recommendations

**Specialized Skills:**
- NestJS (microservice architecture)
- Natural Language Generation (advisory text templating)
- Personalization algorithms (collaborative filtering)
- Push notification services (FCM, APNs)
- SMS gateway integration (Twilio, regional providers)
- MongoDB (farmer preference and feedback storage)
- Redis (advisory caching and deduplication)

**Knowledge Bases:**
- Farmer profile database (farm size, crops, irrigation system, risk tolerance)
- Advisory templates by crop type and growth stage
- Regional agricultural best practices
- Input supplier databases and recommendations
- Market price information for economic advisories
- Historical advisory effectiveness metrics

**Communication Protocol:**

| Direction | Mechanism | Details |
|-----------|-----------|---------|
| Inbound | Kafka Consumer | Consumes from science.irrigation.advisory, science.crophealth.alert, data.weather.forecast |
| Inbound (sync) | REST | Receives direct queries from Orchestrator |
| Outbound (data) | Kafka Producer | Publishes to business.advisory.generated, business.advisory.delivered |
| Outbound (sync) | REST | NestJS endpoints: /api/v1/advisory/personalized, /api/v1/advisory/history |
| Delivery | FCM/APNs/SMS | Push notifications and SMS to mobile devices |
| Storage | MongoDB | Advisory history and farmer interactions |

**Autonomy Level:** Supervised — generates advisories autonomously; high-impact recommendations flagged for review.

**Collaborator Agents:**
- AGENT-001 (Orchestrator) — receives advisory requests
- AGENT-007 (Evapotranspiration) — consumes irrigation schedules
- AGENT-010 (Crop Health) — consumes crop health assessments
- AGENT-002 (Climate) — consumes weather forecasts
- AGENT-016 (Alert and Notification) — dispatches notifications
- AGENT-014 (Knowledge and Training) — links to training content

---

#### AGENT-013: Government Intelligence Agent

| Field | Specification |
|-------|---------------|
| **Agent ID** | AGENT-013 |
| **Name** | Government Intelligence Agent |
| **Layer** | Business Logic |
| **Runtime** | NestJS (Node.js) |

**Unique Role:**
Transforms agricultural data and scientific analyses into policy-relevant intelligence, dashboards, and reports for government officials and decision-makers.

**Core Responsibilities:**
- Generate agricultural production forecasts at regional/national scales
- Create food security early warning indicators
- Produce policy impact assessment reports
- Aggregate territorial planning analyses for zoning decisions
- Generate compliance monitoring reports (environmental regulations)
- Create executive dashboards with KPIs and trend analysis
- Produce statistical bulletins and situation reports
- Coordinate with Territorial Planning Agent for land use policy inputs
- Publish government intelligence events to Kafka

**Specialized Skills:**
- NestJS (microservice architecture)
- Report generation (PDF, Excel, interactive dashboards)
- Data visualization (Chart.js, D3.js server-side rendering)
- Statistical analysis (trend detection, anomaly flagging)
- Elasticsearch (full-text search across reports)
- PostgreSQL (aggregated statistics queries)
- Apache Kafka Producer (intelligence events)

**Knowledge Bases:**
- Government reporting templates and standards
- Food security classification systems (IPC, FEWS NET)
- Agricultural policy frameworks and regulations
- KPI definitions for agricultural monitoring
- Regional administrative boundaries and hierarchies
- Historical policy intervention outcomes

**Communication Protocol:**

| Direction | Mechanism | Details |
|-----------|-----------|---------|
| Inbound | Kafka Consumer | Consumes from data.agristats.updated, science.planning.scenario, science.erosion.risk |
| Inbound (sync) | REST | Receives direct queries from Orchestrator |
| Outbound (data) | Kafka Producer | Publishes to business.gov.intelligence, business.gov.report |
| Outbound (sync) | REST | NestJS endpoints: /api/v1/gov/dashboard, /api/v1/gov/reports |
| Storage | PostgreSQL | Report metadata and generated report references |
| Documents | MinIO | Generated PDF/Excel reports |

**Autonomy Level:** Collaborative — generates intelligence autonomously; policy recommendations require human validation.

**Collaborator Agents:**
- AGENT-001 (Orchestrator) — receives government queries
- AGENT-006 (Agricultural Statistics) — consumes production data
- AGENT-011 (Territorial Planning) — consumes planning analyses
- AGENT-008 (Soil Erosion) — consumes conservation data
- AGENT-009 (Climate Forecasting) — consumes scenario projections

---

#### AGENT-014: Knowledge and Training Agent

| Field | Specification |
|-------|---------------|
| **Agent ID** | AGENT-014 |
| **Name** | Knowledge and Training Agent |
| **Layer** | Business Logic |
| **Runtime** | NestJS (Node.js) |

**Unique Role:**
Manages educational content, training modules, and knowledge dissemination for farmers and extension workers, personalizing learning paths based on agricultural context.

**Core Responsibilities:**
- Manage a content library of agricultural training materials (articles, videos, courses)
- Generate personalized learning paths based on farmer crops and challenges
- Create contextual help content linked to advisory messages
- Track learning progress and certification completion
- Generate FAQ responses using agricultural knowledge base
- Curate news and research updates relevant to user context
- Coordinate with Farmer Advisory Agent for just-in-time learning triggers
- Publish learning events to Kafka

**Specialized Skills:**
- NestJS (microservice architecture)
- Content Management System (Strapi/headless CMS integration)
- Recommendation engine (content-based filtering)
- Full-text search (Elasticsearch)
- Video streaming integration (HLS)
- SCORM/xAPI (learning standard compliance)
- MongoDB (content metadata and user progress)
- Redis (content caching)

**Knowledge Bases:**
- Agricultural training content library
- Crop-specific best practice guides
- Pest and disease identification databases
- Sustainable agriculture technique catalog
- Regional extension service materials
- Research paper abstracts and summaries

**Communication Protocol:**

| Direction | Mechanism | Details |
|-----------|-----------|---------|
| Inbound | Kafka Consumer | Consumes from business.advisory.generated (for contextual learning) |
| Inbound (sync) | REST | Receives direct queries from Orchestrator |
| Outbound (data) | Kafka Producer | Publishes to business.knowledge.recommended, business.knowledge.completed |
| Outbound (sync) | REST | NestJS endpoints: /api/v1/knowledge/search, /api/v1/knowledge/courses |
| Storage | MongoDB | Content metadata and user progress |
| Media | MinIO | Video and document assets |

**Autonomy Level:** Fully autonomous — content delivery and progress tracking operate without human intervention.

**Collaborator Agents:**
- AGENT-001 (Orchestrator) — receives knowledge queries
- AGENT-012 (Farmer Advisory) — triggers contextual learning content
- AGENT-006 (Agricultural Statistics) — consumes data for educational examples

---

### 3.5 Infrastructure and Support Layer

---

#### AGENT-015: Offline Sync and Cache Agent

| Field | Specification |
|-------|---------------|
| **Agent ID** | AGENT-015 |
| **Name** | Offline Sync and Cache Agent |
| **Layer** | Infrastructure |
| **Runtime** | NestJS (Node.js) |

**Unique Role:**
Manages data synchronization between the cloud platform and offline-first mobile clients, ensuring farmers can access critical agricultural data without continuous connectivity.

**Core Responsibilities:**
- Implement CRDT-based conflict resolution for offline data synchronization
- Manage local database schema on mobile devices (SQLite/RxDB)
- Prioritize data for offline availability (recent advisories, field data, maps)
- Handle background sync when connectivity is restored
- Compress and optimize geospatial data for mobile storage
- Manage sync queues with exponential backoff retry
- Monitor sync status and resolve conflicts automatically
- Implement delta sync to minimize bandwidth usage
- Publish sync status events to Kafka

**Specialized Skills:**
- NestJS (microservice architecture)
- RxDB (reactive database for offline-first)
- PouchDB/CouchDB (sync protocol)
- CRDT (Conflict-free Replicated Data Types)
- SQLite (mobile local storage)
- Delta encoding algorithms
- Bandwidth optimization techniques
- Apache Kafka Producer (sync events)

**Knowledge Bases:**
- Mobile data schema definitions
- Sync conflict resolution rules
- Data priority classifications for offline caching
- Network connectivity patterns by region
- Mobile storage constraints and optimization strategies

**Communication Protocol:**

| Direction | Mechanism | Details |
|-----------|-----------|---------|
| Inbound | Kafka Consumer | Consumes from business.advisory.delivered (to cache for offline) |
| Inbound (sync) | REST | Receives sync requests from mobile clients |
| Outbound (data) | Kafka Producer | Publishes to infrastructure.sync.status, infrastructure.cache.updated |
| Outbound (sync) | REST/WebSocket | NestJS endpoints: /api/v1/sync/pull, /api/v1/sync/push |
| Storage | Redis | Sync queue and conflict resolution state |
| CDN | MinIO | Cached map tiles and static assets for offline |

**Autonomy Level:** Fully autonomous — sync operations run automatically based on connectivity events.

**Collaborator Agents:**
- AGENT-001 (Orchestrator) — coordinates sync requests
- AGENT-012 (Farmer Advisory) — provides advisories for offline caching
- AGENT-016 (Alert and Notification) — triggers sync-related notifications

---

#### AGENT-016: Alert and Notification Agent

| Field | Specification |
|-------|---------------|
| **Agent ID** | AGENT-016 |
| **Name** | Alert and Notification Agent |
| **Layer** | Infrastructure |
| **Runtime** | NestJS (Node.js) |

**Unique Role:**
Centralizes all alert generation and notification delivery across the platform, managing multi-channel distribution with priority-based routing and user preference filtering.

**Core Responsibilities:**
- Receive alert triggers from all domain agents
- Classify alerts by severity (critical, warning, informational)
- Route notifications to appropriate channels (push, SMS, email, in-app)
- Respect user notification preferences and quiet hours
- Implement alert deduplication and throttling
- Track notification delivery status and read receipts
- Generate alert analytics (delivery rates, response times)
- Support geo-fenced alerts (location-based triggers)
- Publish notification events to Kafka

**Specialized Skills:**
- NestJS (microservice architecture)
- Firebase Cloud Messaging (FCM) for push notifications
- Apple Push Notification Service (APNs) integration
- Twilio/SNS for SMS delivery
- SendGrid/SES for email notifications
- WebSocket (real-time in-app notifications)
- Geo-fencing algorithms
- Apache Kafka Producer (notification events)

**Knowledge Bases:**
- User notification preferences and channel priorities
- Alert severity classification rules
- Quiet hours and frequency capping policies
- Regional SMS gateway configurations
- Alert template library by type and language

**Communication Protocol:**

| Direction | Mechanism | Details |
|-----------|-----------|---------|
| Inbound | Kafka Consumer | Consumes from multiple topics: science.crophealth.alert, data.weather.alert, business.advisory.urgent |
| Inbound (sync) | REST | Receives direct alert triggers from Orchestrator |
| Outbound (data) | Kafka Producer | Publishes to infrastructure.alert.sent, infrastructure.alert.delivered |
| Outbound (delivery) | FCM/APNs/SMS/Email | Multi-channel notification delivery |
| Storage | MongoDB | Notification history and delivery tracking |
| Cache | Redis | Alert deduplication and throttling state |

**Autonomy Level:** Fully autonomous — alert delivery operates without human intervention; escalation rules configurable.

**Collaborator Agents:**
- AGENT-001 (Orchestrator) — receives escalation triggers
- AGENT-002 (Climate) — triggers weather alerts
- AGENT-010 (Crop Health) — triggers crop stress alerts
- AGENT-012 (Farmer Advisory) — sends advisory notifications
- AGENT-017 (Security) — triggers security alerts

---

#### AGENT-017: Security and Compliance Agent

| Field | Specification |
|-------|---------------|
| **Agent ID** | AGENT-017 |
| **Name** | Security and Compliance Agent |
| **Layer** | Infrastructure |
| **Runtime** | NestJS (Node.js) |

**Unique Role:**
Enforces security policies, data privacy regulations, and access control across the multi-agent system, ensuring agricultural data protection and regulatory compliance.

**Core Responsibilities:**
- Implement OAuth2/JWT token validation for all agent communications
- Enforce role-based access control (RBAC) for user profiles
- Manage API key rotation and service-to-service authentication
- Audit log all agent interactions for compliance
- Detect anomalous access patterns (intrusion detection)
- Enforce data retention and deletion policies
- Manage GDPR/privacy compliance for farmer data
- Encrypt sensitive data at rest and in transit
- Publish security events to Kafka

**Specialized Skills:**
- NestJS Guards and Interceptors
- OAuth2/OIDC (Keycloak/Auth0 integration)
- JWT token management and validation
- RBAC/ABAC policy enforcement
- OpenSSL/TLS configuration
- Audit logging (ELK stack integration)
- Intrusion detection patterns
- Apache Kafka Producer (security events)

**Knowledge Bases:**
- User roles and permission matrix
- Data classification policies
- Regional data protection regulations (GDPR, local laws)
- API security best practices
- Incident response procedures

**Communication Protocol:**

| Direction | Mechanism | Details |
|-----------|-----------|---------|
| Inbound | Kafka Consumer | Consumes from all agent topics (for audit logging) |
| Inbound (sync) | REST | Security endpoints: /api/v1/auth/validate, /api/v1/audit/log |
| Outbound (data) | Kafka Producer | Publishes to infrastructure.security.event, infrastructure.security.alert |
| Outbound (sync) | REST | Token validation and permission checks |
| Storage | PostgreSQL | Audit logs and access records |
| Cache | Redis | Token blacklist and rate limiting counters |

**Autonomy Level:** Supervised — automated for standard security operations; human review for security incidents.

**Collaborator Agents:**
- AGENT-001 (Orchestrator) — validates all incoming requests
- All agents — provides security context for inter-agent communication
- AGENT-016 (Alert) — triggers security breach notifications

---

---

## 4. Agent Communication Protocol

### 4.1 Kafka Topic Hierarchy

All inter-agent communication follows a hierarchical topic naming convention: 

**Topic Categories:**

| Topic Pattern | Purpose | Producers | Consumers |
|---------------|---------|-----------|-----------|
| orchestrator.tasks.{domain} | Task dispatch from orchestrator | AGENT-001 | Target domain agents |
| orchestrator.responses | Response collection to orchestrator | All agents | AGENT-001 |
| data.weather.{type} | Weather data events | AGENT-002 | AGENT-007, 009, 012 |
| data.satellite.{type} | Satellite imagery events | AGENT-003 | AGENT-008, 010, 011 |
| data.soil.{type} | Soil data events | AGENT-004 | AGENT-007, 008, 011 |
| data.hydrology.{type} | Hydrological data events | AGENT-005 | AGENT-007, 009, 011 |
| data.agristats.{type} | Agricultural statistics events | AGENT-006 | AGENT-012, 013, 014 |
| science.et.{type} | Evapotranspiration results | AGENT-007 | AGENT-012 |
| science.erosion.{type} | Erosion analysis results | AGENT-008 | AGENT-011, 013 |
| science.climate.{type} | Climate forecast results | AGENT-009 | AGENT-011, 013 |
| science.crophealth.{type} | Crop health assessments | AGENT-010 | AGENT-012, 016 |
| science.planning.{type} | Planning analysis results | AGENT-011 | AGENT-013 |
| business.advisory.{type} | Advisory delivery events | AGENT-012 | AGENT-014, 015, 016 |
| business.gov.{type} | Government intelligence events | AGENT-013 | External systems |
| business.knowledge.{type} | Training content events | AGENT-014 | AGENT-012 |
| infrastructure.sync.{type} | Sync status events | AGENT-015 | Mobile clients |
| infrastructure.alert.{type} | Alert notification events | AGENT-016 | All agents (as triggers) |
| infrastructure.security.{type} | Security audit events | AGENT-017 | SIEM systems |

### 4.2 Message Format Standard

All Kafka messages follow a canonical envelope format with header, metadata, payload, and context sections.

**Header Fields:**
- messageId: UUID v4 for unique identification
- correlationId: UUID v4 for request-response tracking
- timestamp: ISO 8601 format
- sourceAgent: Agent ID of the producer
- messageType: REQUEST, RESPONSE, EVENT, or COMMAND
- priority: CRITICAL, HIGH, MEDIUM, LOW
- ttl: Time-to-live in seconds

### 4.3 Synchronous Communication (REST)

For latency-critical operations requiring immediate responses:

| Endpoint Pattern | Method | Timeout | Used By |
|-----------------|--------|---------|---------|
| /api/v1/weather/current | GET | 2s | AGENT-001, 012 |
| /api/v1/soil/properties | GET | 3s | AGENT-007, 008 |
| /api/v1/satellite/search | GET | 5s | AGENT-001, 010 |
| /api/v1/et/compute | POST | 10s | AGENT-001, 012 |
| /api/v1/irrigation/schedule | POST | 10s | AGENT-012 |
| /api/v1/crophealth/assess | POST | 15s | AGENT-010, 012 |
| /api/v1/advisory/personalized | GET | 5s | Client apps |
| /api/v1/sync/pull | GET | 30s | Mobile clients |
| /api/v1/sync/push | POST | 30s | Mobile clients |

### 4.4 Event Flow Patterns

**Pattern 1: Data Pipeline (Async)**
External API triggers Data Agent, which publishes to Kafka. Scientific Agent consumes, processes, and publishes results. Business Agent consumes and delivers to users.

**Pattern 2: On-Demand Query (Sync-Async Hybrid)**
User request goes to Orchestrator, which makes synchronous REST call for immediate response while also publishing async events for notifications.

**Pattern 3: Event Reaction (Async)**
Satellite Agent detects new imagery, publishes event. Crop Health Agent processes and publishes alerts. Alert Agent delivers notifications.

**Pattern 4: Scheduled Pipeline (Async)**
Scheduler triggers Data Agents in parallel. Results flow through Kafka to Scientific Agent, then to Business Agents.


---

## 5. Agent Collaboration Patterns

### 5.1 Irrigation Advisory Flow

**Trigger:** Scheduled (daily 6 AM) or on-demand via Orchestrator

**Participants:**
- AGENT-002 (Climate and Weather) provides current and forecast weather
- AGENT-004 (Soil Intelligence) provides soil hydraulic properties
- AGENT-007 (Evapotranspiration Engine) computes ET0 and irrigation schedule
- AGENT-012 (Farmer Advisory) personalizes and delivers recommendations
- AGENT-016 (Alert and Notification) dispatches via push/SMS

**Data Flow:**
1. Weather Agent publishes current conditions and 7-day forecast to  and 
2. ET Agent consumes weather data, fetches soil properties, computes ET0 using FAO-56
3. ET Agent publishes irrigation schedule to 
4. Advisory Agent consumes schedule, personalizes for farmer profile
5. Advisory Agent triggers notification delivery via Alert Agent

### 5.2 Crop Health Alert Flow

**Trigger:** New Sentinel-2 imagery acquisition (every 5 days)

**Participants:**
- AGENT-003 (Satellite) acquires and preprocesses imagery
- AGENT-010 (Crop Health) computes vegetation indices and detects anomalies
- AGENT-012 (Farmer Advisory) generates actionable advice
- AGENT-016 (Alert and Notification) delivers alerts
- AGENT-014 (Knowledge and Training) provides related training content

**Data Flow:**
1. Satellite Agent detects new imagery, computes NDVI/NDWI
2. Satellite Agent publishes to 
3. Crop Health Agent processes indices, detects stress anomalies
4. Crop Health Agent publishes alert to 
5. Alert Agent receives alert, dispatches to farmer devices
6. Advisory Agent links alert to training content from Knowledge Agent

### 5.3 Government Report Flow

**Trigger:** Monthly schedule or government request

**Participants:**
- AGENT-006 (Agricultural Statistics) provides production data
- AGENT-011 (Territorial Planning) provides planning scenarios
- AGENT-008 (Soil Erosion) provides conservation status
- AGENT-009 (Climate Forecasting) provides climate projections
- AGENT-013 (Government Intelligence) aggregates and generates reports

**Data Flow:**
1. Statistics Agent publishes updated production data
2. Planning Agent publishes land suitability scenarios
3. Erosion Agent publishes conservation risk assessments
4. Climate Agent publishes scenario projections
5. Government Intelligence Agent aggregates all data
6. Agent generates PDF/Excel report and executive dashboard

### 5.4 Territorial Planning Flow

**Trigger:** Government request or land use change detection

**Participants:**
- AGENT-004 (Soil Intelligence) provides soil suitability
- AGENT-008 (Soil Erosion) provides erosion risk
- AGENT-009 (Climate Forecasting) provides climate scenarios
- AGENT-003 (Satellite) provides land use/land cover
- AGENT-011 (Territorial Planning) performs spatial analysis
- AGENT-013 (Government Intelligence) provides policy constraints

**Data Flow:**
1. Multiple data agents publish their respective datasets
2. Planning Agent performs multi-criteria suitability analysis
3. Planning Agent publishes suitability maps
4. Government Agent reviews against policy constraints
5. Iterative refinement until final scenario approved
6. Final plan published for government decision-making

### 5.5 Offline Sync Flow

**Trigger:** Mobile app launch, connectivity restoration, or 4-hour interval

**Participants:**
- AGENT-015 (Offline Sync and Cache) manages synchronization
- AGENT-012 (Farmer Advisory) provides advisories for caching
- Mobile client (React Native with WatermelonDB)

**Data Flow:**
1. Mobile app launches, checks connectivity
2. If online: request sync from Sync Agent
3. Sync Agent prioritizes data (recent advisories, field data, map tiles)
4. Delta sync compresses and transmits changes
5. Mobile SQLite database updated with conflict resolution
6. When connectivity returns: push local changes to Sync Agent
7. CRDT-based conflict resolution applied


---

## 6. Mapping to Existing Architecture

### 6.1 NestJS Microservices (Business Logic + Infrastructure)

| Agent | NestJS Module | Database | Key Dependencies |
|-------|--------------|----------|------------------|
| AGENT-001 | api-gateway | Redis | @nestjs/microservices, kafkajs |
| AGENT-012 | advisory-service | MongoDB | @nestjs-push, twilio |
| AGENT-013 | gov-intelligence | PostgreSQL | pdfmake, exceljs |
| AGENT-014 | knowledge-service | MongoDB | @nestjs/elasticsearch |
| AGENT-015 | sync-service | Redis | rxdb, pouchdb |
| AGENT-016 | notification-service | MongoDB | firebase-admin, apn |
| AGENT-017 | security-service | PostgreSQL | passport, keycloak |

### 6.2 FastAPI Microservices (Scientific Processing + Data Integration)

| Agent | FastAPI Router | Database | Key Dependencies |
|-------|---------------|----------|------------------|
| AGENT-002 | /api/v1/weather | Redis | httpx, xarray, pandas |
| AGENT-003 | /api/v1/satellite | PostgreSQL | sentinelhub, rasterio, xarray |
| AGENT-004 | /api/v1/soil | PostGIS | geopandas, pykrige, rasterio |
| AGENT-005 | /api/v1/hydrology | PostGIS | geopandas, xarray |
| AGENT-006 | /api/v1/stats | PostgreSQL | pandas, requests |
| AGENT-007 | /api/v1/et | TimescaleDB | numpy, scipy, pandas |
| AGENT-008 | /api/v1/erosion | PostGIS | geopandas, whitebox |
| AGENT-009 | /api/v1/climate | MinIO | xarray, dask, sklearn |
| AGENT-010 | /api/v1/crophealth | TimescaleDB | rasterio, scipy, sklearn |
| AGENT-011 | /api/v1/planning | PostGIS | geopandas, networkx, pysal |

### 6.3 Technology Stack Summary

**Presentation Layer:**
- Web: React 18 + Vite + MapLibre GL + React Query
- Mobile: React Native + MapLibre Native + WatermelonDB (offline)
- Desktop: PWA (same as web, installed)

**API Gateway (NestJS):**
- GraphQL Gateway + REST endpoints
- Kafka Client (kafkajs) + Redis (ioredis)

**Microservices:**
- NestJS Services: api-gateway, advisory, gov-intelligence, knowledge, sync, notification, security
- FastAPI Services: weather, satellite, soil, hydrology, stats, evapotranspiration, erosion, climate, crophealth, planning

**Data Layer:**
- PostgreSQL 15 + PostGIS 3.4 (primary + spatial)
- TimescaleDB (time-series: NDVI, ET, discharge)
- MongoDB 7 (documents: advisories, content, notifications)
- Redis 7 (cache, sessions, sync state)
- MinIO (object storage: GeoTIFFs, reports, videos)
- Elasticsearch 8 (full-text search, audit logs)

**Message Broker:**
- Apache Kafka 3.6 (event streaming)
- Schema Registry (Avro schemas)

**Infrastructure:**
- Kubernetes (container orchestration)
- Prometheus + Grafana (monitoring)
- Jaeger (distributed tracing)
- Terraform (infrastructure as code)


---

## 7. Implementation Roadmap

### Phase 1: Foundation (Months 1-3)

**Goal:** Establish core infrastructure and data ingestion pipeline

**Priority Agents:**
1. **AGENT-001: Master Orchestrator Agent** - Core routing and request handling
2. **AGENT-002: Climate and Weather Integration Agent** - Weather data ingestion
3. **AGENT-004: Soil Intelligence Agent** - Soil data foundation
4. **AGENT-007: Evapotranspiration and Irrigation Engine Agent** - Core scientific computation
5. **AGENT-017: Security and Compliance Agent** - Security foundation

**Deliverables:**
- Kafka cluster setup with topic hierarchy
- NestJS API Gateway with GraphQL endpoint
- Weather data integration (Open-Meteo + NASA POWER)
- Soil data integration (SoilGrids + local samples)
- FAO-56 ET0 computation endpoint
- JWT-based authentication system
- Basic farmer advisory generation

**Success Criteria:**
- Weather data available within 5 minutes of API update
- ET0 computation completes within 10 seconds
- API Gateway handles 1000 requests/minute
- 99.9% uptime for data ingestion

### Phase 2: Intelligence (Months 4-6)

**Goal:** Add scientific processing and business logic capabilities

**Priority Agents:**
6. **AGENT-003: Satellite and Remote Sensing Agent** - Imagery pipeline
7. **AGENT-010: Crop Health Monitoring Agent** - NDVI/NDWI analysis
8. **AGENT-008: Soil Erosion and Conservation Agent** - RUSLE modeling
9. **AGENT-012: Farmer Advisory Agent** - Personalized advisory delivery
10. **AGENT-016: Alert and Notification Agent** - Multi-channel notifications

**Deliverables:**
- Sentinel Hub integration with automated acquisition
- NDVI/NDWI computation pipeline
- RUSLE erosion risk mapping
- Personalized advisory engine with push notifications
- SMS notification delivery
- Crop stress alert system

**Success Criteria:**
- New satellite imagery processed within 24 hours of acquisition
- Advisories delivered within 5 minutes of trigger event
- 95% notification delivery rate
- Erosion risk maps generated within 30 minutes

### Phase 3: Scale (Months 7-9)

**Goal:** Complete remaining agents and add government/research capabilities

**Priority Agents:**
11. **AGENT-005: Hydrological and Water Resources Agent** - Water data
12. **AGENT-006: Agricultural Statistics Agent** - FAO statistics
13. **AGENT-009: Climate Forecasting and Scenario Agent** - CMIP6 projections
14. **AGENT-011: Territorial Planning Agent** - Spatial planning
15. **AGENT-013: Government Intelligence Agent** - Policy intelligence
16. **AGENT-014: Knowledge and Training Agent** - Educational content
17. **AGENT-015: Offline Sync and Cache Agent** - Mobile offline capability

**Deliverables:**
- Hydrological data integration (USGS NWIS, INAMEH)
- FAO STAT integration with automated imports
- CMIP6 climate downscaling pipeline
- Multi-criteria land suitability analysis
- Government dashboard and reporting
- Training content management system
- Offline-first mobile sync with conflict resolution

**Success Criteria:**
- All 17 agents operational
- End-to-end data pipeline from external API to farmer notification
- Government reports generated automatically
- Mobile app functions fully offline for 72 hours

### Phase 4: Optimization (Months 10-12)

**Goal:** Performance optimization, ML model improvements, and production hardening

**Activities:**
- Optimize Kafka consumer group performance
- Implement ML model retraining pipelines
- Add predictive analytics (yield prediction, pest forecasting)
- Performance tuning for large-scale spatial queries
- Chaos engineering for fault tolerance validation
- Load testing and auto-scaling configuration
- Documentation and developer onboarding

**Success Criteria:**
- 99.95% system availability
- Sub-second response times for cached queries
- Auto-scaling handles 10x traffic spikes
- Complete API documentation

### Phase 5: Evolution (Months 13+)

**Goal:** Continuous improvement and new capability addition

**Potential Additions:**
- AGENT-018: Market Intelligence Agent (commodity prices, trade)
- AGENT-019: Carbon Footprint Agent (carbon sequestration tracking)
- AGENT-020: Drone Integration Agent (UAV imagery processing)
- Integration with IoT sensor networks (soil moisture, weather stations)
- Digital twin capabilities for farm simulation

---

## 8. Appendices

### Appendix A: Agent Summary Table

| ID | Agent Name | Layer | Runtime | Autonomy | Primary Output |
|----|-----------|-------|---------|----------|----------------|
| AGENT-001 | Master Orchestrator Agent | Orchestration | NestJS | Supervised | Routed requests, aggregated responses |
| AGENT-002 | Climate and Weather Integration Agent | Data Integration | Python/FastAPI | Fully Autonomous | Normalized weather data |
| AGENT-003 | Satellite and Remote Sensing Agent | Data Integration | Python/FastAPI | Fully Autonomous | Processed imagery, spectral indices |
| AGENT-004 | Soil Intelligence Agent | Data Integration | Python/FastAPI | Fully Autonomous | Soil property maps, classifications |
| AGENT-005 | Hydrological and Water Resources Agent | Data Integration | Python/FastAPI | Fully Autonomous | Water balance, discharge data |
| AGENT-006 | Agricultural Statistics Agent | Data Integration | Python/FastAPI | Fully Autonomous | Production statistics, benchmarks |
| AGENT-007 | Evapotranspiration and Irrigation Engine Agent | Scientific Processing | Python/FastAPI | Fully Autonomous | ET0, ETc, irrigation schedules |
| AGENT-008 | Soil Erosion and Conservation Agent | Scientific Processing | Python/FastAPI | Fully Autonomous | Erosion risk maps, conservation plans |
| AGENT-009 | Climate Forecasting and Scenario Agent | Scientific Processing | Python/FastAPI | Fully Autonomous | Climate forecasts, SSP scenarios |
| AGENT-010 | Crop Health Monitoring Agent | Scientific Processing | Python/FastAPI | Fully Autonomous | Vegetation indices, stress alerts |
| AGENT-011 | Territorial Planning Agent | Scientific Processing | Python/FastAPI | Collaborative | Suitability maps, zoning plans |
| AGENT-012 | Farmer Advisory Agent | Business Logic | NestJS | Supervised | Personalized advisories |
| AGENT-013 | Government Intelligence Agent | Business Logic | NestJS | Collaborative | Reports, dashboards, KPIs |
| AGENT-014 | Knowledge and Training Agent | Business Logic | NestJS | Fully Autonomous | Training content, learning paths |
| AGENT-015 | Offline Sync and Cache Agent | Infrastructure | NestJS | Fully Autonomous | Synchronized offline databases |
| AGENT-016 | Alert and Notification Agent | Infrastructure | NestJS | Fully Autonomous | Multi-channel notifications |
| AGENT-017 | Security and Compliance Agent | Infrastructure | NestJS | Supervised | Audit logs, access control |

### Appendix B: External API Rate Limits

| API | Free Tier | Paid Tier | Cache Strategy |
|-----|-----------|-----------|----------------|
| Open-Meteo | 10,000/day | Unlimited | 1 hour for current, 6 hours for forecast |
| NASA POWER | Unlimited | N/A | 24 hours for daily data |
| Sentinel Hub | 300 req/min | Higher with subscription | 5 days for imagery |
| SoilGrids | Unlimited | N/A | 30 days (static data) |
| USGS NWIS | Unlimited | N/A | 15 minutes for real-time |
| FAO STAT | 1000 req/hour | Higher with agreement | 24 hours for statistics |
| INAMEH | Variable | Agreement required | 1 hour for station data |

### Appendix C: Data Retention Policies

| Data Type | Hot Storage | Warm Storage | Cold Storage | Deletion |
|-----------|-------------|--------------|--------------|----------|
| Weather data | 7 days (Redis) | 90 days (TimescaleDB) | 10 years (MinIO) | Never |
| Satellite imagery | 30 days (MinIO standard) | 1 year (MinIO infrequent) | 5 years (Glacier) | After 5 years |
| Soil data | 1 year (PostGIS) | 5 years (PostGIS archive) | Permanent | Never |
| ET computations | 30 days (Redis) | 1 year (TimescaleDB) | 5 years (MinIO) | After 5 years |
| Advisories | 30 days (MongoDB) | 1 year (MongoDB archive) | 3 years (MinIO) | After 3 years |
| Audit logs | 90 days (Elasticsearch) | 1 year (MinIO) | 7 years (Glacier) | After 7 years |
| User data | Active (MongoDB) | 1 year after deletion | - | On request |

### Appendix D: Glossary

| Term | Definition |
|------|------------|
| CRDT | Conflict-free Replicated Data Type - data structure for distributed systems |
| DEM | Digital Elevation Model - 3D representation of terrain surface |
| ET0 | Reference evapotranspiration - from standardized grass reference |
| ETc | Crop evapotranspiration - adjusted for specific crop |
| fAPAR | Fraction of Absorbed Photosynthetically Active Radiation |
| Kcb | Basal crop coefficient - ratio of ETc to ET0 |
| LAI | Leaf Area Index - leaf area per unit ground area |
| LS factor | Slope length and steepness factor in RUSLE |
| MCE | Multi-Criteria Evaluation - spatial decision analysis method |
| NDVI | Normalized Difference Vegetation Index - vegetation health indicator |
| NDWI | Normalized Difference Water Index - water content indicator |
| R-factor | Rainfall erosivity factor in RUSLE |
| RUSLE | Revised Universal Soil Loss Equation - erosion prediction model |
| SAVI | Soil Adjusted Vegetation Index |
| SSP | Shared Socioeconomic Pathway - climate scenario framework |
| STAC | SpatioTemporal Asset Catalog - metadata standard for geospatial data |
| SWAT | Soil and Water Assessment Tool - hydrological model |
| WRF-Hydro | Weather Research and Forecasting Hydrological model |

---

**Document End**

*This document serves as the architectural blueprint for the multi-agent system implementation. It should be reviewed and updated as the system evolves.*
