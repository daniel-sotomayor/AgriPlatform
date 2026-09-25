PLAN DE TRABAJO – FASE 3: IMPLEMENTACIÓN Y CODIFICACIÓN
Duración estimada: 90 días hábiles (aprox. 4.5 meses)
Equipo: 5 Desarrolladores (2 Frontend, 1 Backend Node, 1 Backend Python, 1 DBA/DevOps) + 1 QA Engineer + 1 Tech Lead.
Metodología: Scrum con Sprints de 2 semanas (9 Sprints en total).

1. ESTRATEGIA DE DESARROLLO Y CONTROL DE VERSIONES (GitFlow)
Para mantener el orden con 5 desarrolladores y múltiples microservicios, adoptamos GitFlow con monorepo estructurado (usando Turborepo o Nx para organizar los paquetes).

Ramas Principales:

main: Código en producción. Solo se actualiza mediante Pull Requests (PRs) aprobados y después de pasar todas las pruebas.

develop: Integración continua. Aquí se fusionan todas las features completadas.

feature/XX-nombre: Para cada historia de usuario o tarea.

release/vX.X: Para preparar versiones estables antes de pasar a main.

Conventional Commits: Usar mensajes estandarizados (feat:, fix:, docs:, refactor:, test:) para generar automáticamente el CHANGELOG.md.

Política de Pull Requests: Cada PR debe tener al menos 1 aprobación de un compañero, pasar los checks de CI (build y pruebas unitarias) y tener una descripción clara de los cambios.

2. ESTRUCTURA DEL CÓDIGO (Monorepo)
Organizaremos el repositorio para separar claramente las responsabilidades, facilitando el despliegue independiente de cada microservicio.

text
/
├── apps/
│   ├── web/                    # Aplicación Web (React + Vite + MapLibre)
│   ├── mobile/                 # App Móvil (React Native + Expo)
│   └── desktop/                # (Opcional) Electron, compartiendo lógica con web
├── packages/
│   ├── shared-types/           # Interfaces y tipos (TypeScript) compartidos entre frontend y backend Node
│   ├── ui-components/          # Librería de componentes visuales reutilizables (Storybook)
│   └── core-domain/            # Lógica de negocio pura (cálculos FAO-56, RUSLE) en TypeScript (para Node)
├── services/
│   ├── api-gateway/            # Kong / Node.js (NestJS) - Enrutamiento y autenticación
│   ├── ms-agua/                # Microservicio Agua (NestJS)
│   ├── ms-suelo/               # Microservicio Suelo (NestJS)
│   ├── ms-pronostico/          # Microservicio Pronóstico (NestJS)
│   ├── ms-monitoreo/           # Microservicio Monitoreo (Python / FastAPI) - Satélites
│   ├── ms-planificacion/       # Microservicio Planificación (Python / FastAPI) - Modelos futuros
│   ├── ms-noticias/            # Microservicio Noticias (NestJS / CMS)
│   └── workers/                # Procesadores de Kafka (Python) para tareas asíncronas (batch)
├── infra/
│   ├── terraform/              # Definición de infraestructura cloud
│   ├── kubernetes/             # Manifiestos YAML para despliegues
│   └── docker-compose.yml      # Entorno local de desarrollo (Levanta todo)
├── docs/
│   ├── adr/                    # Architecture Decision Records
│   └── api/                    # OpenAPI/Swagger generado automáticamente
└── scripts/                    # Scripts de utilidad (backups, migraciones, etc.)
3. DESARROLLO DE COMPONENTES POR CAPAS (Escritura de Código)
3.1. Desarrollo del Núcleo de Dominio (Días 1–15)
Antes de tocar bases de datos o APIs, escribimos la lógica de negocio pura en TypeScript y Python.

Tarea: Implementar las funciones matemáticas y científicas.

Python (Científico): Crear funciones puras para calcular_evapotranspiracion(punto) usando NumPy, calcular_rusle(factores) y calcular_indice_ndvi(bandas).

TypeScript (Node): Definir las entidades (Parcela, Usuario, Cultivo) y sus métodos de validación (ej. validarGeometria()).

Pruebas: Se escriben pruebas unitarias antes o durante la codificación (TDD parcial). Se usan datos mock (ej. arrays de temperatura) para verificar que las fórmulas devuelven los resultados esperados según papers científicos (FAO-56).

Entregable: Paquetes core-domain (TS) y core-scientific (Python) con su documentación de funciones.

3.2. Desarrollo de los Adaptadores (APIs Externas) (Días 10–25)
Tarea: Implementar las clases que se conectan a NASA POWER, Open-Meteo, Sentinel Hub y SoilGrids.

Estrategia: Crear interfaces en el núcleo (IRepositorioClima, IRepositorioSatelite) e implementar los adaptadores concretos.

Manejo de Errores: Implementar Circuit Breaker y Retry con Backoff Exponencial para manejar caídas de estas APIs externas.

Cacheo: Los adaptadores consultarán primero Redis. Si los datos están en caché y no han expirado (ej. 1 hora para pronósticos), no llaman a la API externa, ahorrando costos y tiempo.

3.3. Desarrollo de la API Gateway y Microservicios Node.js (Días 15–50)
Tarea: Construir los endpoints REST para los módulos de Agua, Suelo, Pronóstico y Noticias.

Estructura (NestJS): Cada microservicio sigue el patrón Controller → Service → Repository.

Controller: Valida los parámetros de entrada (DTOs) y devuelve HTTP 200/400/404.

Service: Contiene la lógica de orquestación. Llama al core-domain y a los adaptadores.

Repository: Utiliza TypeORM o Prisma con el driver de PostGIS para ejecutar consultas espaciales (ej. ST_DWithin).

Seguridad: Implementar Guards de NestJS para verificar el JWT y el RBAC (Roles) en cada endpoint.

Documentación: Swagger/OpenAPI se genera automáticamente con decoradores de NestJS.

3.4. Desarrollo de Microservicios Científicos (Python / FastAPI) (Días 20–55)
Tarea: Implementar endpoints pesados para Monitoreo (Satélites) y Planificación Territorial.

Estructura (FastAPI): Similar a Node, pero con énfasis en procesamiento asíncrono.

Endpoint POST /procesar-imagen: Recibe la geometría de la parcela, publica un evento en Kafka (imagen-procesamiento-solicitado) y devuelve 202 Accepted con un job_id.

Worker: Un consumidor de Kafka (Python) escucha el evento, descarga las imágenes de Sentinel Hub usando eo-learn, ejecuta el cálculo de NDVI, sube el resultado a S3 y actualiza la base de datos con el estado "completado".

Manejo de Memoria: Usar xarray y dask para procesar imágenes grandes sin colapsar la RAM.

3.5. Desarrollo del Frontend (React Web y React Native) (Días 20–80)
Tarea: Construir la interfaz de usuario, priorizando la funcionalidad Offline-First.

Componente Clave 1: Visor de Mapas (MapLibre)

Implementar dibujo de polígonos a mano alzada (mapbox-gl-draw o similar).

Cargar capas base (OpenStreetMap) y capas temáticas (suelos, inundaciones) desde el servidor.

Offline: Usar IndexedDB (con librería idb o Dexie) para almacenar las teselas (tiles) del mapa. El Service Worker intercepta las peticiones de mapas y las sirve desde caché si no hay internet.

Componente Clave 2: Gestión de Estado y Sincronización

Usar Zustand para el estado global (usuario, parcela seleccionada, conexión).

Sincronización: Cuando el usuario dibuja una parcela offline, se guarda en IndexedDB con flag syncPending: true. Al recuperar conexión, un "sincronizador" envía los datos en lote al backend.

Componente Clave 3: Tableros (Dashboards)

Para la vista institucional, usar Recharts o Visx para gráficos de series temporales (pronósticos de lluvia).

Paneles configurables donde el usuario puede arrastrar widgets (ej. "NDVI de mi parcela", "Pronóstico semanal").

3.6. Desarrollo del Sistema de Pagos y Suscripciones (Días 60–75)
Tarea: Integrar los métodos de pago (Stripe, Mercado Pago, y el sistema manual de Referencia Bancaria para Venezuela).

Flujo Manual (Venezuela):

El usuario selecciona "Pago Móvil / Transferencia".

El backend genera un número de referencia único y calcula el monto en Bolívares (consultando la tasa de cambio del día vía API del BCV o DolarToday).

El usuario sube el comprobante (imagen) a través de la app.

Un panel administrativo (construido en React) muestra los comprobantes pendientes. El administrador valida el pago y activa la suscripción manualmente (o mediante OCR con una librería como Tesseract.js para leer el monto).

Flujo Automático (Tarjetas/Billeteras): Usar Stripe Checkout o Mercado Pago API para suscripciones recurrentes (webhooks para manejar renovaciones y cancelaciones).

4. PRUEBAS UNITARIAS (El "Escudo" de Calidad)
No se escribe código sin pruebas. Establecemos un porcentaje de cobertura mínimo del 80%.

Capa	Herramienta	Estrategia
Frontend (React/RN)	Jest + React Testing Library	Probar componentes visuales (ej. el dibujo del mapa se renderiza correctamente). Probar hooks personalizados (ej. useSincronizacion).
Backend Node (NestJS)	Jest + Supertest	Probar controladores (simulando peticiones HTTP) y servicios (mockeando repositorios). Probar la lógica de validación de DTOs.
Backend Python	PyTest + Mock	Probar funciones científicas puras (ej. calcular_ndvi con arrays mock). Probar endpoints de FastAPI (cliente de pruebas). Mockear completamente las APIs externas (Sentinel Hub).
Integración DB	Testcontainers	Usar testcontainers (para Node y Python) para levantar una instancia temporal de PostgreSQL+PostGIS en cada ejecución de pruebas de integración, garantizando que las consultas espaciales funcionan.
5. DOCUMENTACIÓN DEL CÓDIGO (El "Legado" para el Futuro)
Código (Comentarios):

Frontend: JSDoc para funciones complejas de mapas.

Python: Docstrings estilo Google para todas las funciones científicas, explicando la fórmula matemática y las unidades de las variables (ej. temp: array(float) # Temperatura en grados Celsius).

Node: Comentarios en los decoradores y en las clases de servicio.

API (OpenAPI): FastAPI y NestJS generan automáticamente la documentación interactiva (Swagger UI) en /api/docs. Esta es la "biblia" para el frontend.

Architecture Decision Records (ADR): Almacenados en docs/adr/. Cada vez que tomamos una decisión técnica importante (ej. "ADR-003: Usar Kafka en lugar de RabbitMQ por la retención de mensajes"), se documenta con el contexto, la decisión y las consecuencias.

6. INTEGRACIÓN (Ensamblaje del Sistema)
A medida que los componentes se completan, los integramos en un entorno de staging (pre-producción) para probar el flujo completo.

Entorno Local (Docker Compose): Permite a cualquier desarrollador levantar todo el stack (Postgres, Redis, Kafka, todos los microservicios) en su máquina con un solo comando. Esto acelera la integración temprana.

Integración Continua (CI) con GitHub Actions / GitLab CI:

En cada push a develop, el pipeline corre:

Linting (ESLint, Pylint).
Análisis estático de seguridad (SonarQube / Snyk).
Pruebas unitarias de todos los paquetes.
Construcción de imágenes Docker.
Despliegue automático en el clúster de Kubernetes de desarrollo (namespace dev).
Pruebas de Integración de Servicios:

Se implementan pruebas de extremo a extremo (E2E) con Cypress (web) y Detox (móvil) que simulan un usuario creando una parcela, solicitando un pronóstico y validando que la respuesta llega correctamente desde el backend.

Se prueba la comunicación entre Node y Python vía Kafka: el frontend solicita un NDVI, el worker de Python lo calcula y el frontend recibe la notificación por WebSocket.

7. PLAN DE SPRINTS (Hoja de Ruta de 90 Días)
Sprint	Días	Objetivo Principal	Entregables Clave
Sprint 1	1-10	Fundación	- Repositorio configurado (monorepo).
- CI/CD (GitHub Actions) configurado.
- Docker Compose levantando PostGIS, Redis y Kafka.
- Autenticación (Keycloak) integrada con API Gateway.
Sprint 2	11-20	Núcleo de Dominio + Adaptadores	- Funciones de FAO-56 y RUSLE en Python/TS.
- Adaptadores para NASA POWER y Open-Meteo (con cacheo en Redis).
- Primer endpoint funcional: /pronosticos/precipitacion.
Sprint 3	21-30	Módulo Agua y Riego	- CRUD de parcelas (con geometría PostGIS).
- Cálculo de necesidad de riego.
- Frontend: visor de mapa y dibujo de polígonos.
Sprint 4	31-40	Módulo Suelos + Planificación (Base)	- Endpoint de clasificación de capacidad de uso.
- Integración con SoilGrids.
- Frontend: capas de suelos en el mapa.
Sprint 5	41-50	Módulo Pronósticos + Monitoreo (Batch)	- Flujo Kafka para cálculo asíncrono de NDVI.
- Worker en Python procesando Sentinel-2.
- Frontend: gráficos de pronóstico mensual.
Sprint 6	51-60	Offline-First + Sincronización	- Service Workers para caché de mapas.
- Sincronización de parcelas offline (IndexedDB).
- Flag de "Conexión" en UI.
Sprint 7	61-70	Módulo Noticias + Sistema de Pagos	- Panel de administración de noticias.
- Integración de Stripe/Mercado Pago.
- Flujo manual de pago por referencia bancaria (subida de comprobantes).
Sprint 8	71-80	Módulo Planificación Territorial (Avanzado)	- Capas de escenarios futuros (CMIP6).
- Cálculo de caudales futuros (SWAT).
- Dashboard institucional (múltiples gráficos).
Sprint 9	81-90	Cierre, Refactorización y Pruebas de Carga	- Code freeze.
- Pruebas de rendimiento con k6 (simular 5,000 usuarios).
- Corrección de bugs críticos.
- Documentación final actualizada.
8. CRITERIOS DE ACEPTACIÓN DE LA FASE
Para pasar a la Fase 4 (Pruebas / QA), se deben cumplir:

□ El 100% de las historias de usuario del MVP (Mínimo Producto Viable) están codificadas e integradas.
□ La cobertura de pruebas unitarias es ≥ 80% para el código crítico (dominio, adaptadores, controladores).
□ El entorno de Staging está desplegado y funcional. El equipo de QA puede acceder a él.
□ La integración con todas las APIs externas (NASA, Open-Meteo, Sentinel) ha sido probada exitosamente (incluso simulando fallos).
□ El flujo Offline-First ha sido validado manualmente (apagar internet y dibujar una parcela).
□ No hay vulnerabilidades críticas reportadas por SonarQube o Snyk.
Conclusión de la Fase 3: Al finalizar estos 90 días, el producto deja de ser un conjunto de documentos para convertirse en un software vivo y funcional. El agricultor podrá abrir la app (en web o móvil), dibujar su parcela, ver su pronóstico y recibir alertas, aunque esté en una zona sin señal. El gobierno podrá visualizar mapas de planificación territorial. El backend estará orquestando microservicios en Python y Node, procesando imágenes satelitales mediante colas de Kafka. El sistema está listo para ser sometido a las pruebas de aceptación y rendimiento en la Fase 4.

