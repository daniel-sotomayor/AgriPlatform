PLAN DE TRABAJO – FASE 2: DISEÑO DE ARQUITECTURA Y DETALLADO
Duración estimada: 25 días hábiles
Equipo involucrado: Ingeniero Principal de Software, Arquitecto de Sistemas, Líderes Técnicos (Frontend, Backend Node, Backend Python), DBA, Especialista en Seguridad (DevSecOps), UX/UI Designer.

1. DISEÑO DE LA ARQUITECTURA GENERAL (Días 1–10)
1.1. Estilo Arquitectónico (El "Patrón Maestro")
Optamos por una Arquitectura Hexagonal (Puertos y Adaptadores) combinada con Microservicios por Dominio. Esto aísla la lógica de negocio de los detalles externos (APIs, bases de datos, interfaces de usuario) y permite evolucionar cada módulo de forma independiente.

Núcleo (Core): Contiene las entidades de dominio (Parcela, Cultivo, Usuario, CapaGeo) y las reglas de negocio (cálculo de evapotranspiración, clasificación de suelos, etc.). Este núcleo no depende de frameworks ni de infraestructura.

Puertos (Interfaces): Definen cómo el núcleo se comunica con el mundo exterior (repositorios, servicios de notificación, APIs externas). Ej. IRepositorioParcela, IServicioPronostico.

Adaptadores: Implementan esos puertos para tecnologías concretas (PostgreSQL, Redis, Open-Meteo, Sentinel Hub). Cambiar un adaptador (ej. de Open-Meteo a ECMWF) no afecta al núcleo.

1.2. Diagrama de Componentes de Alto Nivel (Descripción Textual)
text
+-----------------------------------------------------------+
|                   CAPA DE PRESENTACIÓN                      |
|  (Web PWA, React Native Mobile, Desktop via Electron)      |
|  - MapLibre GL JS/Native para mapas vectoriales            |
|  - Zustand para estado global                              |
|  - Service Workers para offline-first                      |
+--------------------------+--------------------------------+
                           │ HTTPS / WebSockets
+--------------------------v--------------------------------+
|                   API GATEWAY (Kong / AWS API Gateway)    |
|  - Autenticación (OAuth2/JWT)                              |
|  - Rate Limiting (por IP y usuario)                        |
|  - Enrutamiento a microservicios                           |
+--------------------------+--------------------------------+
                           │
+--------------------------v--------------------------------+
|              MICROSERVICIOS POR DOMINIO (Kubernetes)       |
+--------+---------+--------+---------+---------+----------+
|  Agua  |  Suelo  | Pronóst.| Monitoreo| Planif. | Noticias |
| (Node) | (Node)  | (Node)  | (Python) | (Python)| (Node)  |
+--------+---------+--------+---------+---------+----------+
   │         │         │         │         │         │
   └─────────┴─────────┴─────────┴─────────┴─────────┘
                           │
+--------------------------v--------------------------------+
|              CAPA DE DATOS Y ALMACENAMIENTO                |
|  - PostgreSQL + PostGIS + TimescaleDB (datos geo y series)|
|  - Redis (caché de respuestas y sesiones)                 |
|  - S3 / MinIO (archivos raster, GeoJSON, PDFs)            |
+-----------------------------------------------------------+
                           │
+--------------------------v--------------------------------+
|              ADAPTADORES DE DATOS EXTERNOS                 |
|  - NASA POWER, Open-Meteo, Sentinel Hub, SoilGrids, etc.  |
|  - Manejados con colas (Kafka) para procesos batch        |
+-----------------------------------------------------------+
1.3. Stack Tecnológico Definitivo (Con Versiones Estables)
Capa	Tecnología	Versión	Justificación Adicional
Frontend Web	React + TypeScript + Vite	React 18, TS 5.0, Vite 4	Vite ofrece HMR ultrarrápido y compilación optimizada.
Frontend Móvil	React Native + Expo	RN 0.72, Expo 49	Expo simplifica el desarrollo y las actualizaciones OTA.
Visualización Mapas	MapLibre GL JS (web) / GL Native (móvil)	v3.0+	Soporte nativo de tiles vectoriales en caché (offline).
Backend API (Orquestación)	Node.js + NestJS	Node 20 LTS, NestJS 10	NestJS ofrece módulos, inyección de dependencias y soporte para GraphQL/REST.
Backend Científico	Python + FastAPI	Python 3.11, FastAPI 0.100	FastAPI genera automáticamente OpenAPI y es asíncrono.
Base de Datos	PostgreSQL + PostGIS + TimescaleDB	PostgreSQL 16, PostGIS 3.4, TimescaleDB 2.11	TimescaleDB optimiza las consultas de series temporales (caudales, pronósticos).
Caché y Mensajería	Redis + Apache Kafka	Redis 7.2, Kafka 3.6	Redis para caché de API; Kafka para eventos asíncronos (procesamiento de satélites).
Orquestación	Kubernetes + Istio (Service Mesh)	K8s 1.28, Istio 1.20	Istio añade mTLS, trazabilidad y control de tráfico entre microservicios.
Infraestructura como Código	Terraform + Ansible	Terraform 1.6, Ansible 9	Terraform para recursos cloud, Ansible para configuración de nodos.
Autenticación	Keycloak (open-source)	22.0	Soporte nativo para OAuth2, OpenID Connect y federación LDAP.
Monitoreo	Prometheus + Grafana + ELK	Prometheus 2.47, Grafana 10, ELK 8.11	Prometheus para métricas, ELK para logs centralizados.
1.4. Modelo de Datos Conceptual (Entidades Principales y Relaciones)
text
USUARIO (id, nombre, email, rol [agricultor, funcionario, investigador], 
         suscripcion_id, fecha_registro, ultimo_acceso)
  │
  ├─ 1..* PARCELA (id, usuario_id, nombre, geometria(Polygon), 
  │              extension_ha, cultivo_id, fecha_creacion)
  │       │
  │       └─ 1..* REGISTRO_RIEGO (id, parcela_id, fecha, 
  │                                volumen_recomendado, volumen_aplicado, 
  │                                metodo_riego)
  │
  ├─ 1..* ALERTA (id, usuario_id, tipo [riesgo_sequia, lluvia_fuerte, 
  │               estres_hidrico, exceso_nitrogeno], fecha_generacion, 
  │               leida, descripcion, coordenadas)
  │
  └─ 1 SUSCRIPCION (id, usuario_id, plan [demo, productor, productor_plus, 
                     institucional], fecha_inicio, fecha_fin, estado, 
                     metodo_pago, referencia_pago)

CAPA_GEO (id, nombre, tipo [capacidad_suelo, uso_suelo, 
          escurrimiento, inundacion, caudales], 
          geometria(Geometry), metadata JSON, fecha_actualizacion)
          │
          └─ 1..* PROYECCION_FUTURA (id, capa_id, escenario [cmip6_ssp245, 
                                      cmip6_ssp585], anio, geometria)

CULTIVO (id, nombre_comun, nombre_cientifico, 
         coeficiente_evapotranspiracion, ciclo_dias, 
         temperatura_optima, humedad_optima)

MODELO_EJECUCION (id, nombre_modelo [rusle, fao56, swat], 
                  parametros JSON, estado [en_cola, procesando, completado], 
                  fecha_inicio, fecha_fin, resultado_url)
Índices espaciales: Todos los campos geométricos tendrán índices GIST de PostGIS para consultas rápidas (ej. SELECT * FROM parcela WHERE ST_Within(geom, ST_MakeEnvelope(...))).

1.5. Diseño de la API (REST + WebSockets para notificaciones)
Endpoints Principales (versión /api/v1):

Método	Endpoint	Descripción	Autenticación
POST	/auth/login	Inicio de sesión (devuelve JWT)	No
POST	/auth/register	Registro de nuevo usuario	No
GET	/user/profile	Obtener perfil y suscripción	Sí (JWT)
POST	/parcelas	Crear nueva parcela (polígono GeoJSON)	Sí
GET	/parcelas/{id}	Obtener detalle de parcela	Sí
PUT	/parcelas/{id}	Actualizar cultivo o geometría	Sí
GET	/riego/recomendacion/{parcela_id}	Calcula necesidad de riego (diario)	Sí
GET	/pronosticos/precipitacion?lat=&lon=&fecha_inicio=&fecha_fin=	Pronóstico mensual	Sí
GET	/suelos/capacidad?bbox=	Devuelve capa de capacidad de uso en formato GeoJSON	Sí
POST	/satelite/indices	Solicita cálculo de NDVI/NDWI para parcela (proceso asíncrono)	Sí
GET	/notificaciones/stream	WebSocket para alertas en tiempo real	Sí
GET	/exportaciones/{id}	Descargar reporte en PDF/CSV/GeoJSON	Sí
Estrategia de Versionado: Usaremos v1 estable, y mantendremos compatibilidad hacia atrás durante al menos 2 versiones.

2. DISEÑO DETALLADO (Días 11–20)
2.1. Diagrama de Clases (Núcleo de Dominio - Extracto)
A continuación, representación textual de las clases principales y sus relaciones (similar a UML).

typescript
// Módulo Agua y Riego
class Parcela {
  id: UUID;
  nombre: string;
  geometria: GeoJSON.Polygon;
  extensionHa: number;
  cultivo: Cultivo;
  usuario: Usuario;
  registrosRiego: RegistroRiego[];
  
  calcularNecesidadRiego(fecha: Date): RecomendacionRiego {
    // Usa la fórmula de evapotranspiración (FAO-56)
    // Requiere datos de temperatura, radiación, velocidad del viento
  }
}

class Cultivo {
  id: UUID;
  nombre: string;
  kc: number; // Coeficiente de cultivo
  cicloDias: number;
  tempOptima: number;
  humedadOptima: number;
}

class RecomendacionRiego {
  volumenRecomendado: number; // litros/m²
  fecha: Date;
  alerta: TipoAlerta; // 'sequia', 'lluvia_fuerte', 'normal'
}

// Módulo Suelos
class CapaSuelo {
  id: UUID;
  tipo: 'capacidad_uso' | 'perdida_suelo' | 'degradacion';
  geometria: GeoJSON.MultiPolygon;
  claseCapacidad: number; // I a VIII (USDA)
  factorErosion: number; // RUSLE
  metadatos: Map<string, any>;
  
  calcularPerdidaSuelo(parcela: Parcela, lluviaAnual: number): number {
    // Aplica la ecuación RUSLE
  }
}

// Módulo Pronósticos
interface IServicioPronostico {
  obtenerPrecipitacionMensual(lat: number, lon: number, meses: number): Promise<SerieTemporal>;
  obtenerTemperaturaMensual(lat: number, lon: number, meses: number): Promise<SerieTemporal>;
}

class AdaptadorOpenMeteo implements IServicioPronostico {
  // Implementación específica para Open-Meteo
}

// Módulo Monitoreo
class ProcesadorSatelital {
  async procesarIndice(parcela: Parcela, indice: 'NDVI' | 'NDWI', fecha: Date): Promise<ResultadoIndice> {
    // 1. Descarga imagen de Sentinel Hub (adaptador)
    // 2. Aplica corrección atmosférica
    // 3. Calcula índice píxel a píxel
    // 4. Guarda en S3 y registra en BD
  }
}
2.2. Definición de Funciones Clave (Firmas y Lógica)
Función	Módulo	Parámetros	Retorno	Algoritmo / Dependencias
calcularEvapotranspiracion	Agua	tempMedia, radiacionSolar, humedadRelativa, velocidadViento	mm/día	Ecuación de Penman-Monteith (FAO-56)
calcularRiegoRequerido	Agua	evapotranspiracion, kc, coberturaSuelo, eficienciaRiego	mm/día	Balance hídrico: ETo * kc - lluvia_efectiva
clasificarCapacidadUso	Suelos	pendiente, textura, profundidad, drenaje, pH	Clase I-VIII	Metodología USDA (factores limitantes)
calcularErosionRUSLE	Suelos	R (erosividad lluvia), K (erodabilidad), LS (longitud pendiente), C (cobertura), P (prácticas)	t/ha/año	Ecuación universal RUSLE
procesarImagenSatelital	Monitoreo	boundingBox, fecha, banda (RGB/NIR/SWIR)	array de píxeles (numpy)	Usa librería eo-learn o rasterio para extraer bandas y calcular índices
generarPronosticoBatch	Pronósticos	lista de parcelas, horizonte (corto/mediano/largo)	archivo CSV con predicciones	Orquestador que lanza tareas en Kafka y consume de Open-Meteo/NASA POWER
2.3. Manejo de Errores y Logging Estratégico
Errores de Negocio: Excepciones tipadas (ParcelaNoEncontradaError, DatosClimaticosNoDisponiblesError). La API responde con códigos HTTP semánticos (404, 422, 503).

Errores de Infraestructura: Timeouts, fallas de conexión a APIs externas. Se implementa circuit breaker (usando Resilience4j o similar) para evitar cascadas de fallos.

Logging Centralizado: Todos los microservicios envían logs en formato JSON a un clúster ELK. Se incluye traceId y spanId (propagación de contexto) para seguir una solicitud a través de múltiples servicios.

2.4. Interacción entre Módulos (Flujo de Datos)
Consulta de Pronóstico y Riego: El usuario abre la app → solicita pronóstico de precipitación → API Gateway enruta al microservicio de Pronósticos → este consulta su caché (Redis) o, si caducó, llama al adaptador Open-Meteo → guarda en TimescaleDB → devuelve JSON al frontend.

Cálculo de Erosión (proceso pesado): Usuario solicita cálculo de pérdida de suelo → microservicio Suelos publica evento calculo-rosion-solicitado en Kafka → un worker en Python consume el evento, descarga datos de SoilGrids y SRTM, ejecuta RUSLE (puede tardar varios minutos) → guarda resultado en S3 y notifica al usuario vía WebSocket.

Alerta de Estrés Hídrico: Diariamente, un cron job (programado en Kubernetes) ejecuta un proceso que revisa todas las parcelas activas → para cada una, obtiene imágenes Sentinel-2 recientes (adaptador) → calcula NDWI → si el índice está por debajo del umbral, genera una Alerta y la envía mediante notificación push (Firebase Cloud Messaging / OneSignal).

3. MODELADO DE AMENAZAS (Días 21–25)
Utilizamos el marco STRIDE (Spoofing, Tampering, Repudiation, Information Disclosure, Denial of Service, Elevation of Privilege) para identificar vulnerabilidades y diseñar contramedidas desde el inicio.

3.1. Identificación de Activos Críticos
Datos de Usuario: nombres, correos, suscripciones, ubicación exacta de parcelas.

Datos Geoespaciales: capas de suelos, pronósticos, imágenes procesadas.

Credenciales: JWT, claves de API externas (Open-Meteo, Sentinel Hub).

Infraestructura: Kubernetes cluster, bases de datos, almacenamiento S3.

3.2. Análisis de Amenazas (STRIDE) y Contramedidas
Amenaza	Descripción	Impacto	Contramedida en el Diseño
Spoofing (Suplantación)	Un atacante obtiene credenciales de un agricultor y accede a sus datos.	Alto	- Autenticación multifactor (MFA) opcional para funcionarios.
- JWT con tiempo de expiración corto (15 min) y refresh token rotativo.
- Rate limiting por IP y usuario.
Tampering (Manipulación)	Modificación de los datos de pronóstico o parcelas en tránsito.	Alto	- Todas las comunicaciones TLS 1.3.
- Firma digital en eventos de Kafka (integridad).
- Hashes de archivos en S3 (MD5/SHA-256) para detectar corrupción.
Repudiation (Repudio)	Un usuario niega haber realizado una acción (ej. eliminación de parcela).	Medio	- Logs de auditoría centralizados (ELK) con trazabilidad de cada acción.
- Firma no repudio en operaciones críticas (usar JWT con nonce).
Information Disclosure (Fuga de Datos)	Exposición de datos de parcelas o de suscripciones.	Alto	- Cifrado en reposo (AES-256) en PostgreSQL y S3.
- Políticas de acceso IAM (Kubernetes RBAC) para que solo el microservicio de autenticación pueda leer tablas de usuarios.
- Enmascaramiento de datos en logs (no mostrar email completo).
Denial of Service (DoS)	Ataque que satura los microservicios o la API externa (ej. millones de peticiones).	Alto	- API Gateway con rate limiting (500 peticiones/min por usuario).
- Escalado horizontal automático (Kubernetes HPA).
- Caché de respuestas (Redis) para pronósticos frecuentes.
- Timeouts agresivos (5 segundos para consultas a externas).
Elevation of Privilege (Escalada de Privilegios)	Un usuario agricultor accede a funcionalidades de administrador.	Alto	- RBAC estricto con roles anidados.
- Validación de permisos en cada endpoint (NestJS guards).
- Separación de bases de datos: una para usuarios, otra para administradores.
3.3. Modelado de Amenazas Específicas del Dominio Agrícola
Amenaza: Manipulación de datos de pronóstico para influir en los precios de los commodities.

Contramedida: Validación cruzada con múltiples fuentes (Open-Meteo + NASA POWER). Si difieren >20%, se genera una alerta interna y se bloquea la publicación.

Amenaza: Robo de datos de parcelas por parte de corporaciones para especulación de tierras.

Contramedida: Política de privacidad que impide la venta de datos. Los datos de parcelas individuales son anonimizados para cualquier uso agregado (estadísticas regionales).

Amenaza: Interceptación de WebSockets para suplantar alertas falsas.

Contramedida: WebSockets sobre TLS y autenticación en el handshake (JWT en el query string).

3.4. Plan de Pruebas de Seguridad (Fase de Diseño)
Análisis Estático de Seguridad (SAST): Herramientas como SonarQube o Snyk se integrarán en el pipeline CI/CD para detectar vulnerabilidades en el código (inyección SQL, XSS, etc.) antes de desplegar.

Pruebas de Penetración (Pentesting): Se contratará a un equipo externo para simular ataques en el entorno de staging, antes del lanzamiento.

4. ENTREGABLES DE LA FASE 2
Al finalizar estos 25 días, el equipo habrá generado:

Documento de Arquitectura de Alto Nivel (AD): Diagramas, descripción de componentes, decisiones justificadas.

Especificación de API (OpenAPI 3.0): Definición completa de endpoints, parámetros, respuestas y códigos de error.

Modelo de Datos Físico (DDL): Scripts de creación de tablas, índices espaciales, particiones de TimescaleDB.

Diseño Detallado de Clases y Funciones: Documento con firmas de métodos, algoritmos y dependencias.

Modelo de Amenazas (Threat Model): Matriz STRIDE con contramedidas y plan de pruebas de seguridad.

Repositorio Base (Boilerplate): Configuración inicial de los microservicios (NestJS, FastAPI) con autenticación, logging y conexión a BD, listo para comenzar el desarrollo en la Fase 3.

5. CRITERIOS DE ACEPTACIÓN DE LA FASE
Para pasar a la Fase 3 (Desarrollo), se deben cumplir:

□ El arquitecto ha validado que la solución cumple con los requisitos no funcionales (escalabilidad, rendimiento, seguridad).
□ El modelo de amenazas ha sido revisado por un especialista en seguridad y las contramedidas están presupuestadas.
□ Los desarrolladores han revisado y entendido los diagramas; no hay dudas sobre la interacción entre módulos.
□ El equipo de UX/UI ha aprobado que la arquitectura soporta las funcionalidades Offline-First y los flujos de usuario definidos.
□ Se ha acordado la estrategia de versionado y despliegue continuo.
Conclusión de la Fase 2: Hemos transformado los requisitos en un plano sólido. Ahora sabemos exactamente cómo se comunicarán los microservicios, qué tablas tendrá la base de datos, cómo se manejarán los procesos pesados y, lo más importante, cómo defenderemos la plataforma de ataques. Con este diseño, los desarrolladores pueden comenzar a escribir código con la seguridad de que están construyendo sobre cimientos de clase mundial.
