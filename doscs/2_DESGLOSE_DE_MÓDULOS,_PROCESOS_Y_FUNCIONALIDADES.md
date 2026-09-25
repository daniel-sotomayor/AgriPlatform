MÓDULO 1: AGUA Y RIEGO (La "Calculadora de la Hidratación")
Objetivo: Decirle al agricultor cuándo, cuánto y cómo regar para no desperdiciar agua ni estresar la planta.

Tipo	Funcionalidad	Proceso Interno (¿Cómo lo hace?)
Principal	1.1 Cálculo de necesidades de riego (diario/mensual)	El usuario dibuja su parcela en el mapa. El sistema cruza la ubicación con datos satelitales de temperatura, viento y radiación solar. Aplica la fórmula científica de Evapotranspiración (FAO-56) para calcular cuánta agua ha perdido el suelo y cuánta necesita el cultivo para recuperarse.
Principal	1.2 Alertas de riego	Si el sistema detecta que la humedad del suelo está por debajo del umbral crítico para ese cultivo (ej. maíz), o si pronostica lluvias fuertes, envía una alerta al teléfono diciendo: "Riega hoy" o "No riegues, va a llover mañana".
Secundaria	1.3 Estimación de volumen total del ciclo	Calcula cuántos litros/metros cúbicos de agua necesitará el agricultor durante los 3 o 4 meses que dura el cultivo. Esto sirve para que el productor planifique su presupuesto de combustible/electricidad.
Secundaria	1.4 Caudal multitemporal en ríos	Cruza datos históricos de lluvia con modelos hidrológicos para mostrar cuánta agua trae el río cercano hoy, y cuánto traerá en los próximos meses (si habrá suficiente para bombear o si el río va a secarse).
MÓDULO 2: CONSERVACIÓN DE SUELOS Y TIERRA (El "Médico del Terreno")
Objetivo: Evitar que la tierra se degrade, se erosione o se malutilice, asegurando que sirva para cultivar durante décadas.

Tipo	Funcionalidad	Proceso Interno (¿Cómo lo hace?)
Principal	2.2 Clasificación de capacidad de uso	El sistema superpone capas de pendiente del terreno (topografía), tipo de suelo (arcilloso, arenoso) y clima. Siguiendo la clasificación científica (ej. USDA), le dice: "Tu tierra es Clase II: buena para cultivos anuales con cuidado" o "Es Clase VI: solo sirve para pastos o reforestación".
Principal	2.3 Cuantificación de pérdida de suelo	Aplica el modelo RUSLE (Ecuación Universal de Pérdida de Suelo). Toma datos de lluvia, tipo de suelo, longitud de la pendiente y cobertura vegetal. El resultado es una cifra: "Vas a perder 15 toneladas de tierra por hectárea este año".
Secundaria	2.1 Medidas prácticas de conservación	Según el problema detectado (erosión, falta de nutrientes), el sistema sugiere acciones concretas como: "Construye curvas a nivel", "Siembra barreras vivas de pasto" o "Aplica cal para bajar la acidez".
Secundaria	2.4 Limitantes y condiciones de manejo	Especifica qué obstáculos tiene esa tierra (ej. "poca profundidad", "pedregosa") y da instrucciones de cómo manejarla para no dañarla más.
MÓDULO 3: PRONÓSTICOS (El "Climatólogo Personal")
Objetivo: Quitarle la incertidumbre al clima, permitiendo planificar siembras y cosechas con semanas o meses de antelación.

Tipo	Funcionalidad	Proceso Interno (¿Cómo lo hace?)
Principal	3.1 Pronóstico de precipitación mensual (corto, mediano, largo plazo)	Se conecta a bases de datos de modelos climáticos globales (como el ECMWF europeo o el GFS americano). Baja las proyecciones de lluvia para los próximos 1, 3 y 6 meses y las ajusta a la zona exacta de la parcela.
Principal	3.2 Pronóstico de temperatura media mensual	Mismo proceso anterior, pero filtrado por temperatura. Esto es vital porque si la temperatura sube mucho durante la floración, el cultivo se daña.
Secundaria	3.3 Pronóstico de precipitación diaria	Proyección a muy corto plazo (día a día) para tomar decisiones inmediatas, como: "¿Tiendo la cosecha al sol hoy o la guardo?".
MÓDULO 4: MONITOREO DE SALUD AGRÍCOLA (El "Drone Espacial")
Objetivo: Detectar problemas en las plantas antes de que el ojo humano los vea, usando satélites que toman fotos de la finca cada pocos días.

Tipo	Funcionalidad	Proceso Interno (¿Cómo lo hace?)
Principal	4.1 Monitoreo de estrés hídrico y 4.4 Humedad superficial	Analiza imágenes satelitales infrarrojas y de radar. Calcula índices como el NDWI (Índice de Agua). Si el satélite ve que las plantas reflejan menos agua de la normal, salta la alerta de sequía antes de que la planta se marchite.
Principal	4.2 Monitoreo de deficiencia de nitrógeno	Usa bandas espectrales específicas (el color de la clorofila). Si el satélite detecta un tono amarillento en el verdor (índice NDVI bajo), avisa que falta nitrógeno para que el agricultor aplique fertilizante solo donde hace falta.
Secundaria	4.3 Magnitudes de variables agroclimáticas	Muestra en la finca datos actuales de temperatura, humedad relativa y viento, para que el agricultor sepa qué condiciones climáticas está soportando su cultivo en tiempo real.
Secundaria	4.5 Niveles de embalses y 4.6 Escurrimiento superficial	Utiliza imágenes satelitales de altimetría para medir el nivel del agua de los lagos/represas cercanos, y modelos de escorrentía para saber si el agua de lluvia se está infiltrando o se está escapando por la superficie.
MÓDULO 5: PLANIFICACIÓN TERRITORIAL (El "Mapa del Futuro")
Objetivo: Principalmente para Gobiernos y grandes planificadores, este módulo muestra escenarios futuros para evitar desastres y hacer políticas agrarias inteligentes.

Tipo	Funcionalidad	Proceso Interno (¿Cómo lo hace?)
Principal	5.1 Clasificación de uso futuro y 5.6 Caudal futuro en ríos	Toma los pronósticos de cambio climático (modelos CMIP6) y los mete en modelos hidrológicos (ej. SWAT). Proyecta cómo será la capacidad del suelo y el agua de los ríos dentro de 10 o 20 años.
Principal	5.2 Zonificación por probabilidad de inundaciones	Cruza mapas de elevación (LIDAR) con proyecciones de lluvia extrema. Genera un mapa de calor que muestra las zonas que inevitablemente se van a inundar, para prohibir cultivos o viviendas ahí.
Secundaria	5.3 Degradación relativa de suelos y 5.5 Nicho agroclimático	Detecta zonas que están empeorando su calidad. Además, identifica qué cultivos nuevos (ej. soja, cacao) podrían adaptarse al clima futuro de esa región, sirviendo para la reconversión productiva.
Secundaria	5.4 Cálculo de módulos de escurrimiento	Calcula cuántos litros por segundo genera cada kilómetro cuadrado durante una lluvia. Esto es esencial para dimensionar cuán grandes deben ser los canales de drenaje o los puentes.
MÓDULO 6: NOTICIAS Y CAPACITACIÓN (El "Periódico del Campo")
Objetivo: Mantener al usuario actualizado y educado sin que tenga que buscar información externa.

Tipo	Funcionalidad	Proceso Interno (¿Cómo lo hace?)
Principal	6.1 Buenas prácticas agrícolas y 6.3 Información agroclimática	Un equipo técnico (agrónomos) redacta artículos cortos y visuales sobre cómo sembrar, podar o manejar plagas, y los publica en la app.
Secundaria	6.2 Noticias tecnológicas y 6.4 Riego técnico	Difunde novedades (ej. nuevos fertilizantes, sistemas de riego por goteo innovadores) y casos de éxito de otros agricultores.
BONDADES (BENEFICIOS) QUE OFRECE EL PROYECTO EN SU CONJUNTO
Las funcionalidades suenan bien, pero ¿qué gana realmente el usuario? Aquí las bondades traducidas en resultados concretos:

1. Bondades Económicas (Ahorro y Ganancias)

Ahorro de agua y energía: Al regar justo lo necesario, se reduce la factura de la electricidad o el gasoil usado para bombear agua entre un 20% y 40%.

Reducción de insumos: Al saber exactamente dónde falta nitrógeno (Módulo 4), el agricultor no echa fertilizante en toda la finca, solo en las zonas amarillas. Ahorra en químicos.

Menor pérdida de cosechas: Al tener alertas de heladas o sequías con días de antelación, el productor puede cosechar antes o proteger los cultivos, evitando pérdidas totales.

2. Bondades Ambientales (Sostenibilidad)

Protección de acuíferos: Al no regar de más, no se extrae agua subterránea en exceso, evitando que los pozos se sequen.

Suelo vivo: Al saber cuánta tierra se pierde por erosión y aplicar las medidas de conservación sugeridas, se evita que los ríos se llenen de lodo y se mantiene la capa fértil para los hijos de los agricultores.

3. Bondades Operativas y Sociales (Tranquilidad y Tiempo)

Toma de decisiones segura: El agricultor deja de preguntar "¿qué hago?" y pasa a saber "esto es lo que dice la ciencia". Reduce el estrés y la incertidumbre.

Ahorro de tiempo: Ya no necesita recorrer físicamente toda la finca para revisar si hay plagas o sequía; el satélite le da un "mapa de calor" de la finca en segundos.

Empoderamiento: El pequeño agricultor accede a la misma tecnología que usan las grandes multinacionales, nivelando el campo de juego.

4. Bondades Estratégicas (Para el País / Gobierno)

Seguridad alimentaria: Al aumentar los rendimientos y evitar pérdidas, el país produce más comida, bajando la dependencia de importaciones.

Prevención de desastres: Con los mapas de inundaciones y caudales futuros (Módulo 5), el gobierno sabe dónde NO debe dar permisos de construcción o siembra, ahorrando millones en reconstrucciones por desastres naturales.

Políticas basadas en datos: Los ministerios pueden diseñar subsidios, seguros agrícolas y créditos sabiendo exactamente qué zonas son más productivas o más riesgosas.

En conclusión: Este proyecto no es solo una "app bonita". Es un sistema de alerta temprana, una calculadora de rendimiento y un planificador territorial, todo en uno. Su mayor bondad es convertir la incertidumbre del campo en certeza matemática, permitiendo que el agricultor duerma tranquilo sabiendo que sus decisiones están respaldadas por satélites y ciencia, y que el gobierno pueda planificar el futuro del territorio sin improvisar.