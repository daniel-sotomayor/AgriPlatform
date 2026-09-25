PLAN DE TRABAJO – FASE 5: DESPLIEGUE E IMPLANTACIÓN EN PRODUCCIÓN
Duración estimada: 12 días hábiles
Equipo: 1 DevOps/Ingeniero de Infraestructura, 1 Tech Lead, 1 DBA, 1 QA Engineer (para verificación post-despliegue).
Estrategia de Despliegue: Rolling Update con Canary Release para servicios críticos (cero caídas garantizadas).

1. PREPARACIÓN PARA EL DESPLIEGUE (Días 1–4)
1.1. Configuración del Entorno de Producción (Infraestructura Final)
Creación de Recursos Cloud: Ejecutar los scripts de Terraform para levantar el clúster de Kubernetes (EKS/AKS) en la región más cercana a los usuarios (ej. AWS São Paulo (sa-east-1) para menor latencia en Sudamérica).

Configuración de Secretos (Sensitive Data):

Almacenar en AWS Secrets Manager o Vault todas las credenciales:

Claves API de Open-Meteo, NASA POWER, Sentinel Hub.

Contraseñas de PostgreSQL, Redis y Kafka.

JWT Secret Key y claves de Stripe/Mercado Pago (en modo producción).

Nunca hardcodear secretos en el código. Se inyectan como variables de entorno en los pods de Kubernetes.

1.2. Migración de Datos (Esquema y Carga Inicial)
Backup de Seguridad: Antes de ejecutar cualquier migración, hacer un dump completo de la base de datos de Staging (por si algo sale mal, tener un punto de restauración).

Ejecución de Migraciones (DDL): Usar un Kubernetes Job (ej. typeorm migration:run para Node, y alembic upgrade head para Python) que se ejecute antes de desplegar los nuevos microservicios. Esto asegura que la base de datos esté lista para recibir el nuevo código.

Carga de Datos Maestros (Seeders):

Insertar los cultivos base (Maíz, Arroz, Papa, Café, Cacao) con sus coeficientes (Kc) y ciclos.

Insertar las capas geoespaciales estáticas (límites municipales, red hidrográfica nacional) en PostGIS.

Crear el usuario administrador root para el panel de control interno.

1.3. Plan de Rollback (El "Paracaídas")
Estrategia: Si el despliegue falla, el comando kubectl rollout undo deployment/ms-agua revierte a la versión anterior en menos de 2 minutos.

Base de Datos: Todas las migraciones deben ser reversibles (ej. down migrations). En caso de error crítico, restauramos el dump de seguridad y volvemos a la versión anterior de los microservicios.

2. ESTRATEGIA DE DESPLIEGUE (Días 5–8)
2.1. Construcción y Subida de Imágenes (Container Registry)
Pipeline CI/CD (GitHub Actions / GitLab CI): Al hacer push a la rama main (con el tag v1.0.0), el pipeline:

Ejecuta las pruebas de humo (Smoke Tests) para asegurar que no se rompió nada en el merge final.
Construye las imágenes Docker de todos los microservicios.
Escanea las imágenes con Trivy (en busca de vulnerabilidades en las librerías base).
Sube las imágenes al Amazon ECR (Elastic Container Registry) o Docker Hub privado.
2.2. Despliegue en Kubernetes (Rolling Update)
Orden de Despliegue (Crítico):

Infraestructura: Actualizar primero los StatefulSets (PostgreSQL, Redis, Kafka) si hay cambios (aunque en este release no debería haber cambios mayores).
Microservicios sin dependencias: Desplegar ms-noticias (el más aislado).
Microservicios de Datos: Desplegar ms-agua, ms-suelo, ms-pronostico.
Microservicios Científicos (Pesados): Desplegar ms-monitoreo y ms-planificacion (Python). Estos tienen más memoria, así que se usa Rolling Update con un maxSurge del 25% para no saturar el clúster.
API Gateway: Desplegar el API Gateway al final (NestJS). Cuando este se levanta, el sistema entra en funcionamiento total.
Canary Release (Despliegue Gradual) para el Worker de Python: Para el worker-procesamiento (el que descarga imágenes de Sentinel), desplegamos solo el 10% del tráfico a la nueva versión. Si en 1 hora no hay errores en los logs, escalamos al 100%.

2.3. Despliegue de Frontend (Web y Móvil)
Web (PWA):

Subir los archivos estáticos (build de React + Vite) a un bucket de S3 y servir mediante CloudFront (CDN).

Purga de caché: Invalidar la caché de CloudFront para que los usuarios reciban la nueva versión.

Móvil (React Native):

Android: Generar el archivo .aab (Android App Bundle) y subirlo a la Google Play Console a la pista de producción (revisión de Google tarda 2-24 horas).

iOS: Generar el .ipa y subirlo a App Store Connect (revisión de Apple puede tardar hasta 48 horas).

Estrategia: Lanzar primero un "Soft Launch" (Pista Interna/Alpha) para el equipo de QA y los 10 agricultores piloto. Si todo funciona, pasar a Producción abierta.

3. VERIFICACIÓN POST-DESPLIEGUE (SMOKE TESTING) (Días 9–10)
El Día del Lanzamiento (Go-Live Day), el equipo de QA y el Tech Lead ejecutan un Checklist de Smoke Tests en el entorno de producción real.

ID	Escenario de Prueba	Acción	Resultado Esperado	Estado
ST-01	Health Checks	Consultar GET /health de todos los microservicios y la API Gateway.	Todos devuelven {"status":"UP"}. Tiempo < 200ms.	☐
ST-02	Autenticación	Registrar un nuevo usuario (campesino) y hacer Login.	Llega correo de confirmación. JWT generado correctamente.	☐
ST-03	Core GIS (Parcela)	Iniciar sesión en la Web, dibujar un polígono de 5 hectáreas en el mapa, guardar.	La parcela aparece en el mapa al recargar. La geometría se guarda en PostGIS.	☐
ST-04	Offline-First	En el móvil, poner modo avión, abrir la app y visualizar el mapa.	El mapa base (teselas) se muestra sin errores. La app muestra "Modo sin conexión".	☐
ST-05	API Externa (Pronóstico)	Solicitar pronóstico de precipitación para los próximos 3 meses en coordenadas de Barinas.	Los datos llegan en < 1.5s (gracias a Redis). Las fechas y valores son coherentes.	☐
ST-06	Proceso Batch (Satélite)	Solicitar el cálculo de NDVI para la parcela creada en ST-03.	El sistema devuelve 202 Accepted con job_id. A los 5 minutos, la notificación WebSocket llega al frontend con el resultado.	☐
ST-07	Sistema de Pagos (Stripe)	Realizar una suscripción de prueba al plan "Productor" con tarjeta de prueba (modo simulación).	Stripe redirige a éxito. El webhook actualiza el estado del usuario a "Premium" en la BD.	☐
ST-08	Exportación	Descargar un reporte de riego en PDF y la capa de suelos en GeoJSON.	Los archivos se descargan sin corrupción y abren correctamente.	☐
Criterio de Pase: Si los 8 escenarios críticos pasan, se declara el "Go-Live exitoso". Si falla ST-03 o ST-05, se activa el rollback inmediato.

4. MONITOREO Y ALERTAS EN VIVO (A Partir del Día 10, Continuo)
Una vez desplegado, no podemos dormirnos. La operación es crucial.

4.1. Tableros de Control (Grafana)
Dashboard de Negocio: Número de usuarios registrados, suscripciones activas, parcelas creadas, consultas por hora.

Dashboard de Rendimiento: Tiempo de respuesta de la API (percentil 95), uso de CPU/RAM de cada pod de Kubernetes, latencia de las conexiones a PostgreSQL.

Dashboard de Errores: Tasa de error HTTP (códigos 5xx), logs de excepciones en el clúster de ELK.

4.2. Alertas Automáticas (Prometheus + Alertmanager)
Configurar alertas que disparen notificaciones a Slack/Telegram del equipo técnico:

Alerta Crítica (P0): ErrorRate > 5% durante 2 minutos. (Se activa el protocolo de incidentes).

Alerta de Rendimiento: API Response Time > 2s durante 3 minutos. (Indica que hay que escalar pods).

Alerta de Almacenamiento: S3 Bucket > 80% de capacidad (para no quedarnos sin espacio para imágenes satelitales).

5. LOGÍSTICA DEL LANZAMIENTO (Día 11)
Comunicación a Usuarios: Enviar un correo masivo a los 500 usuarios de la lista de espera (Early Adopters) con el enlace de descarga y un video tutorial de 2 minutos.

Activación de Suscripciones: Activar el plan "Demo Gratis" por defecto para todos los nuevos registros, y el plan "Productor" para los 10 finqueros piloto (gratis durante 3 meses como agradecimiento).

Centro de Ayuda: Publicar las preguntas frecuentes (FAQ) y habilitar un chat de soporte (ej. Zendesk) para atender dudas en vivo durante las primeras 72 horas.

6. PLAN DE CONTINGENCIA (Día 12 – "Día de Estabilización")
Monitoreo Humano 24/7: El Tech Lead y el DevOps rotan turnos para estar pendientes de las alarmas durante los primeros 3 días.

Hotfix Inmediato: Si se detecta un bug P0 (ej. el cálculo de riego está dando valores erróneos por un cambio en la API de NASA), el equipo tiene autorización para hacer un Hotfix directo a main sin pasar por el ciclo completo de SCRUM, siempre que lo revise otro compañero.

7. CRITERIOS DE ACEPTACIÓN PARA FINALIZAR LA FASE
Para dar por concluido el despliegue y pasar a la Fase 6 (Operación y Mantenimiento Continuo), debemos tener:

□ Entorno de Producción: Todos los microservicios están levantados y estables (sin reinicios forzados en las últimas 24 horas).
□ Post-Despliegue: El checklist de Smoke Tests (8 puntos) está completamente marcado como "Aprobado" en producción.
□ Tiendas de Apps: La aplicación está disponible para descarga en Google Play y App Store (o al menos en revisión aprobada).
□ Pagos: El flujo de suscripción (Stripe y Referencia Manual) funciona y genera el cambio de rol en el sistema.
□ Monitoreo: Los paneles de Grafana y las alertas de Prometheus están configurados y disparando notificaciones correctamente.
□ Comunicación: Se ha notificado a los primeros usuarios el lanzamiento oficial.
Conclusión de la Fase 5: En estos 12 días, la plataforma ha dejado de ser un proyecto de desarrollo para convertirse en un servicio vivo. El agricultor en el campo ya puede usar la herramienta, y el gobierno ya tiene acceso a los datos de planificación. La infraestructura está monitoreada, las alertas están configuradas y el equipo está listo para reaccionar ante cualquier imprevisto. El sistema ha nacido.