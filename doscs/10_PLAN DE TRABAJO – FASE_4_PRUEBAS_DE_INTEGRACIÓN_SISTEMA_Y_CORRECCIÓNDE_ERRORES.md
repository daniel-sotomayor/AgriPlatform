PLAN DE TRABAJO – FASE 4: PRUEBAS DE INTEGRACIÓN, SISTEMA Y CORRECCIÓN DE ERRORES
Duración estimada: 30 días hábiles (6 semanas)
Equipo: 2 Ingenieros de QA (Automation & Manual), 1 DevOps (para entornos de pruebas), 1 Líder Técnico y todos los desarrolladores (para correcciones).
Entornos: Staging (espejo de producción) y Sandbox (para pruebas destructivas).

1. ESTRATEGIA GENERAL DE PRUEBAS (El "Embudo de Calidad")
Adoptamos el modelo de Pirámide de Pruebas invertida ligeramente, poniendo mucho peso en las pruebas de integración y sistema, dado el alto acoplamiento con fuentes externas y la criticidad de los datos geoespaciales.

Nivel de Prueba	Enfoque	Herramientas	Responsable
1. Pruebas Unitarias	(Ya realizadas en Fase 3)	Jest, PyTest	Devs
2. Pruebas de Integración	Comunicación entre servicios, Bases de datos, APIs externas	Postman/Newman, Testcontainers, Pact (Contract Testing)	QA + Devs
3. Pruebas de Sistema (E2E)	Flujos completos de usuario (offline/online, web/móvil)	Cypress (Web), Detox (Móvil), Playwright	QA
4. Pruebas de Rendimiento	Escalabilidad, latencia, estrés bajo 5,000 usuarios concurrentes	k6, Locust, JMeter	QA + DevOps
5. Pruebas de Seguridad	Validación del Threat Model (OWASP)	OWASP ZAP, Burp Suite, Snyk	QA + DevSecOps
6. Pruebas de Aceptación (UAT)	Validación con usuarios reales (agricultores y funcionarios)	Entorno controlado + Feedback manual	Product Owner + Usuarios
2. PRUEBAS DE INTEGRACIÓN (Días 1–8)
Objetivo: Verificar que los módulos "hablan" entre sí correctamente y que el sistema digiere los datos externos sin atragantarse.

2.1. Integración API Gateway ↔ Microservicios
Acción: Probar que el enrutamiento funciona. Ej. POST /auth/login redirige al servicio de autenticación; GET /parcelas va al microservicio de Agua y devuelve datos filtrados por JWT.

Caso Crítico: Probar la propagación del contexto (Trace-ID). Un error en el microservicio de Suelos debe reflejarse con el mismo ID de trazabilidad en el log de la API Gateway para depurar rápidamente.

Herramienta: Postman + Newman con colecciones que simulan la secuencia completa (Login → Obtener Token → Crear Parcela → Consultar Riego).

2.2. Integración con Bases de Datos (PostGIS y TimescaleDB)
Acción: Validar que las consultas espaciales (ej. ST_Intersects) devuelven resultados exactos.

Caso de Prueba: Insertar una parcela con un polígono específico (coordenadas conocidas). Consultar "todas las parcelas dentro de un bounding box". Verificar que la parcela aparece y los cálculos de área en hectáreas son correctos con 2 decimales de precisión.

Rendimiento en Índices: Ejecutar consultas complejas (unión de 3 capas de suelo) y medir tiempos. Si supera los 500ms, se debe revisar el índice GIST o reescribir la consulta.

2.3. Integración con APIs Externas (Los "Adaptadores")
Esta es la zona de mayor riesgo. Pasamos de los mocks a las fuentes reales.

Caso 1 (NASA POWER / Open-Meteo): Solicitar pronóstico de precipitación para 5 coordenadas distintas (costa, montaña, llano). Validar que los datos llegan en el formato esperado (JSON) y que el cacheo en Redis funciona (segunda llamada debe ser 10 veces más rápida).

Caso 2 (Sentinel Hub): Solicitar el procesamiento de una imagen para una parcela de 50 ha. Verificar que el worker de Python consume el mensaje de Kafka, descarga la imagen y sube el resultado a S3. Validar que el webhook/WebSocket notifica al frontend cuando el procesamiento termina.

Caso de Falla (Circuito): Simular la caída de Open-Meteo (apagar el mock o bloquear la IP). Verificar que el Circuit Breaker se abre (devuelve datos en caché o error 503) y que el sistema no colapsa.

2.4. Pruebas de Contrato (Pact) entre Frontend y Backend
Acción: Asegurar que el frontend (React) y el backend (NestJS) están alineados en el formato de los datos.

Método: El QA genera un "Contrato" (ej. el endpoint /parcelas debe devolver { id, nombre, geometria: { type, coordinates } }). Si el backend cambia la estructura (ej. renombra geometria a geom), la prueba de contrato falla en el pipeline de CI, evitando errores en producción.

3. PRUEBAS DE SISTEMA (END-TO-END) (Días 9–18)
Objetivo: Simular la vida real del usuario. Probar el sistema en su totalidad, desde que el agricultor abre la app hasta que recibe una alerta en su teléfono.

3.1. Flujo "Happy Path" (Usuario Campesino)
Registro: Crear cuenta con correo y contraseña. Validar que llega el correo de verificación (usar un servicio de captura de emails para pruebas).

Login y Onboarding: Iniciar sesión. Se le pide dibujar su parcela. Probar el dibujo con distintos niveles de zoom y formas complejas (polígonos con muchos vértices).

Selección de Cultivo: Elegir "Maíz" de la lista. El sistema calcula la evapotranspiración y muestra la recomendación de riego en el dashboard principal (verde/amarillo/rojo).

Solicitud de Pronóstico: Navegar a la pestaña de pronósticos. Seleccionar "3 meses". El gráfico de barras debe actualizarse con datos reales de NASA POWER.

Alerta Push: (Prueba manual) Forzar una alerta de "Riesgo de Sequía" desde el panel de administración. Verificar que la notificación push llega al dispositivo móvil (Firebase Cloud Messaging) y a la web (Service Worker).

Descarga de Reporte: Generar un PDF con el plan de riego mensual. Verificar que el archivo descargado contiene los gráficos y la tabla de datos correcta.

3.2. Flujo "Offline-First" (El crítico para el campo)
Prerrequisito: Desconectar el dispositivo de internet (modo avión).

Escenario 1: Abrir la app, ver el mapa base (que debe estar en caché). Dibujar una nueva parcela. Guardarla. La app debe mostrar un icono de "sincronización pendiente" (relojito).

Escenario 2: Consultar el pronóstico en caché. Los datos deben ser los de la última conexión, con un indicador claro de "Última actualización: hace 2 días".

Escenario 3: Reconectar el internet. El "sincronizador" debe subir la parcela dibujada offline y descargar los nuevos pronósticos. La UI debe actualizarse sin necesidad de recargar la página.

3.3. Flujo "Gobierno / Funcionario" (Dashboard Pesado)
Escenario: Iniciar sesión con un rol de "Planificador Nacional". Visualizar el mapa de Capacidad de Uso de Suelo para todo el estado de Apure.

Acción: Aplicar filtros (municipio, tipo de suelo). Activar la capa de "Probabilidad de Inundación 2030". Verificar que el mapa se renderiza sin congelarse (debe cargar en menos de 5 segundos).

Exportación: Descargar la vista actual en GeoJSON y Shapefile (SHP). Verificar que el archivo descargado se puede abrir en QGIS sin errores.

3.4. Prueba de Compatibilidad Multiplataforma
Web: Probar en Chrome, Firefox y Safari (versiones recientes y 2 versiones atrás).

Móvil: Probar en dispositivos de gama baja (Android 10 con 2GB de RAM) y gama alta (iPhone 14). Verificar el rendimiento del mapa en los de gama baja (debe ser aceptable, sin caídas de frames).

Escritorio: Probar la PWA instalada como aplicación en Windows/Mac (si aplica).

4. CORRECCIÓN DE ERRORES (EL CICLO DE "BURN DOWN") (Días 1–30, en paralelo)
La corrección de errores no es una fase aislada; es un proceso continuo que se intensifica a partir del Día 5.

4.1. Triaje y Priorización (Matriz Severidad vs. Impacto)
Prioridad	Definición	Ejemplo (en este proyecto)	Plazo de Corrección
P0 (Crítico)	Bloquea el flujo principal. No hay workaround.	No se puede dibujar la parcela.
El cálculo de riego devuelve NaN.
El login no funciona.	24 horas (Hotfix directo a main).
P1 (Alto)	Función importante falla, pero hay workaround.	Las alertas push no llegan al móvil.
La descarga de PDF sale en blanco.	3 días (incluido en el sprint actual).
P2 (Medio)	Afecta la experiencia, pero no la funcionalidad central.	El gráfico de pronóstico no tiene tooltips.
El texto de la interfaz se corta en pantallas pequeñas.	Siguiente Sprint (o al final de la fase).
P3 (Bajo)	Cosmético o muy específico.	Un color en el mapa no coincide con la leyenda.
Tiempo de carga 0.5s más lento de lo esperado.	Backlog (se arregla si sobra tiempo).
4.2. Proceso de Reporte y Corrección
QA encuentra un bug: Registra en JIRA / ClickUp con:

Pasos para reproducir (Steps to reproduce).

Evidencia (captura de pantalla, video, HAR file de red).

Logs extraídos del sistema (Trace-ID).

Asignación: El Tech Lead asigna el ticket al desarrollador propietario del módulo.

Corrección: El Dev crea una rama hotfix/descripcion-bug, escribe el código, añade una prueba unitaria que falla si el bug vuelve a aparecer (Regression test), y hace el PR.

Re-Testing: El QA ejecuta la prueba manual y automatizada asociada. Si pasa, se cierra el ticket. Si no, se devuelve al Dev.

Merge y Deploy: El hotfix se fusiona a develop y se despliega a Staging para validación final antes de pasar a producción.

5. PRUEBAS DE RENDIMIENTO Y CARGA (Días 19–24)
Objetivo: Garantizar que cuando 5,000 agricultores revisen el pronóstico durante una ola de calor, el servidor no se caiga.

Escenario 1 (Carga Constante): Simular 1,000 usuarios simultáneos consultando el endpoint /riego/recomendacion durante 10 minutos. Medir el tiempo de respuesta (debe ser < 300ms en el percentil 95).

Escenario 2 (Pico de Tráfico - Spike): Simular 5,000 usuarios en 1 minuto (todos entrando a las 6:00 AM a revisar el clima). Verificar que el sistema escala automáticamente (Kubernetes HPA levanta nuevos pods) y que no hay error 500.

Escenario 3 (Procesamiento Batch): Lanzar 100 solicitudes de procesamiento de NDVI a la vez (Kafka). Verificar que el worker de Python encola y procesa sin colapsar la memoria RAM (monitorear con Grafana). El tiempo total de procesamiento no debe exceder los 10 minutos para 100 parcelas.

Herramientas: k6 (para scripting de carga) y Grafana para visualizar métricas de CPU/RAM en tiempo real durante la prueba.

6. PRUEBAS DE SEGURIDAD (Días 25–27)
Objetivo: Validar el modelo de amenazas creado en la Fase 2.

Pruebas Automatizadas (SAST/DAST):

OWASP ZAP escanea la aplicación web en Staging en busca de vulnerabilidades comunes (XSS, SQL Injection, CSRF).

Snyk revisa las dependencias (npm, pip) en busca de vulnerabilidades conocidas (CVE).

Pruebas Manuales (Pentesting):

Intentar acceder a un endpoint de administrador con un JWT de agricultor (Prueba de Elevación de Privilegios).

Intentar inyectar SQL en los parámetros de búsqueda de parcelas (ej. ?name=parcela' OR '1'='1).

Verificar que las contraseñas se almacenan con hash (bcrypt) y no en texto plano en la base de datos.

7. PRUEBAS DE ACEPTACIÓN DEL USUARIO (UAT) (Días 28–30)
Objetivo: El último filtro. ¿Le gusta esto al agricultor? ¿Le sirve al funcionario?

Grupo de Prueba: Invitar a 10 agricultores (los que participaron en la Fase 1) y a 3 funcionarios del ministerio.

Entorno: Staging, pero con datos reales de sus propias fincas (si las tienen) o datos de prueba regionales.

Método:

Entregar un dispositivo (tablet/teléfono) con la app instalada.

Darles un escenario: "Usted va a sembrar maíz la próxima semana. Use la app para decidir si regar o no."

Observar en silencio (no ayudar) para ver dónde se confunden.

Recolectar feedback en una encuesta sencilla (escala de 1 a 5 en: Facilidad de uso, Utilidad de la información, Confianza en los datos, Velocidad de la app).

Criterio de Aprobación: Puntuación promedio ≥ 4.0 en utilidad y facilidad de uso. Si no, se documentan los cambios y se planifican para la siguiente fase (operación continua).

8. CRITERIOS DE ACEPTACIÓN PARA FINALIZAR LA FASE
Para dar por concluida la Fase 4 y pasar a la Fase 5 (Despliegue y Operación), el sistema debe cumplir con:

□ Cobertura de Pruebas: Todas las historias de usuario del MVP tienen al menos un caso de prueba E2E automatizado que pasa en el pipeline de CI.
□ Cero Bugs P0/P1: Todos los errores críticos y altos están corregidos y verificados en Staging.
□ Rendimiento: Las pruebas de carga con 5,000 usuarios muestran que el tiempo de respuesta promedio es inferior a 500ms y el error rate es inferior al 1%.
□ Seguridad: El escaneo OWASP ZAP no muestra vulnerabilidades de severidad Alta o Crítica.
□ UAT: El feedback de los agricultores y funcionarios es positivo (promedio ≥ 4/5) y los cambios solicitados son factibles para la fase de operación.
□ Documentación: El CHANGELOG.md está actualizado con todos los bugs corregidos y las versiones estables.
Conclusión de la Fase 4: Durante este mes, el sistema ha sido sometido a un riguroso escrutinio. Hemos verificado que el mapa se dibuja sin internet, que el pronóstico no falla aunque la API externa esté lenta, y que 5,000 usuarios pueden consultar sus parcelas sin que el servidor se incendie. Ahora tenemos un producto robusto, validado por usuarios reales y listo para enfrentar el polvo y el sol del campo.

¿Pasamos a la Fase 5: Despliegue, Operación y Difusión, donde publicaremos la app en las tiendas, activaremos las suscripciones y empezaremos a monitorear el sistema en producción?

