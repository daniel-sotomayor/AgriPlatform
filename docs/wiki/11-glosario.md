# 11. Glosario Técnico

Términos que aparecen en la plataforma, explicados como se lo contarías a un vecino en el cafetal. En orden alfabético.

---

### API (Interfaz de Programación)

Forma en que dos programas se comunican entre sí. En el plan Empresarial, tu empresa puede conectar otros sistemas (contabilidad, inventario) directamente con AgriPlatform vía API.

### Balance hídrico

Cuenta de agua de tu parcela: **cuánta entra** (lluvia + riego) menos **cuánta sale** (la que la planta transpira y el suelo evapora). Si el balance es negativo sostenido, hay sequía; si es positivo excesivo, hay encharcamiento.

### Cortinas rompevientos

Líneas de árboles o arbustos que frenan el viento. Beneficios: menos erosión eólica, menos evaporación y mejor clima para el cultivo.

### CSV / Excel / PDF

Tres formatos de exportar datos: **CSV** (texto plano, versátil), **Excel** (hoja de cálculo lista) y **PDF** (documento presentable para imprimir o compartir).

### ET₀ (Evapotranspiración de referencia)

Cantidad de agua que evaporaría y transpiraría una superficie cubierta de hierba bien regada, en un día dado. Es la "unidad de medida" con la que se calcula todo lo demás. La plataforma la deriva del clima de tu zona.

### FAO-56

Manual de referencia de la Organización de las Naciones Unidas para la Alimentación y la Agricultura (FAO) sobre el **cálculo de necesidades hídricas de los cultivos**. Usa la ET₀ y un coeficiente por cultivo (Kc). Es el estándar internacional — y el motor de la calculadora de riego de AgriPlatform.

### GeoJSON

Formato estándar para describir formas geográficas (polígonos, líneas, puntos) en computadora. Cuando dibujas tu parcela, su forma se guarda como polígono compatible con este estándar.

### Kc (Coeficiente de cultivo)

Número que representa cuánta agua consume un cultivo en comparación con la "hierba de referencia" de la ET₀. Un maíz en floración tiene Kc alto; una planta joven, Kc bajo.

### Microservicios

Arquitectura de software donde cada función (clima, riego, alertas…) vive en su propio módulo independiente. AgriPlatform usa **11 microservicios** — esto le permite escalar bien y evolucionar cada parte por separado.

### NASA POWER

Servicio de la NASA que ofrece datos climáticos históricos y de pronóstico de forma abierta. En AgriPlatform es una de las dos fuentes de clima (junto a Open-Meteo).

### NDWI (Índice de Agua)

Mide el **contenido de agua** en la vegetación y el suelo usando imágenes satelitales. Valores bajos = estrés hídrico. Ver [Salud de Cultivos](05-salud-cultivos-y-analisis.md).

### NDVI (Índice de Vegetación)

Mide qué tan **verde y viva** está la vegetación usando la diferencia entre luz roja e infrarroja que reflejan las plantas. Va de 0 (sin vegetación) a 1 (vegetación densa y sana). Ver [Salud de Cultivos](05-salud-cultivos-y-analisis.md).

### Open-Meteo

Servicio de pronóstico del tiempo **gratuito y de código abierto**. En AgriPlatform provee el pronóstico hasta 16 días para la coordenada de tu parcela.

### Polígono de parcela

La forma que dibujas sobre el mapa satélite para delimitar tu terreno. De sus coordenadas salen todos los cálculos: clima "de ahí", satélite "de ahí", alertas "de ahí".

### Riego por goteo / aspersión / manto

Formas de llevar agua al cultivo: **goteo** (goteros punto a punto), **aspersión** (rociadores) y **manto** (inundación controlada por gravedad). La plataforma los conoce porque el tipo de riego cambia las recomendaciones.

### RUSLE / Erosión

**Erosión** es la pérdida de suelo por agua o viento. Modelos como RUSLE estiman cuánto suelo se pierde al año en una parcela según pendiente, lluvia, suelo y prácticas de manejo. El módulo de Conservación de Suelos usa este tipo de evaluación.

### Sentinel-2

Constelación de **satélites de observación de la Tierra** de la Agencia Espacial Europea (ESA). Sus imágenes, de acceso abierto, son la materia prima del NDVI y NDWI de AgriPlatform.

### SoilGrids (ISRIC)

Base de datos global con propiedades del suelo (arcilla, arena, materia orgánica, pH…) a resolución de 250 metros, mantenida por el Instituto Internacional de Análisis de Sistemas Aplicados a la Agricultura (ISRIC). AgriPlatform la usa para la ficha de suelo de tus parcelas.

### UMBRAL / Severidad de alerta

Punto a partir del cual una condición climática deja de ser "dato" y se vuelve "peligro". Las alertas se clasifican en **crítica** (actúa ya), **advertencia** (prepárate) e **información** (monitorea).

### USGS

Servicio Geológico de Estados Unidos. Provee los datos de **caudales de ríos y estaciones hidrológicas** que usa AgriPlatform.

### Zonificación multi-criterio

Técnica del [Plan Territorial](06-suelos-y-plan-territorial.md): superponer varios criterios (suelo, pendiente, clima, agua) para dividir un territorio en zonas con uso recomendado.

---

**Volver al [índice de la wiki](README.md)** · **Siguiente:** [12. Preguntas Frecuentes →](12-preguntas-frecuentes.md)
