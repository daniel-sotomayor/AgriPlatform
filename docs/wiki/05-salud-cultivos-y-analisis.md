# 5. Salud de Cultivos y Análisis

Si el clima te dice *qué va a pasar* y el riego te dice *cuánto agua dar*, la **Salud de Cultivos** te dice *cómo está la planta hoy* — vista desde el espacio.

## Salud de Cultivos (menú → Salud Cultivos)

### La idea en cristiano

Los satélites de la misión **Sentinel-2** de la Agencia Espacial Europea sobrevuelan tu zona y capturan imágenes. De esas imágenes, AgriPlatform calcula dos índices:

- **NDVI** (Índice de Vegetación de Diferencia Normalizada): mide qué tan verde y viva está la planta. Valores altos = vegetación frondosa; bajos = planta escasa, débil o muerta.
- **NDWI** (Índice de Agua): mide el contenido de agua en la vegetación y el suelo. Valores bajos = la planta está sufriendo sed.

Ambos se presentan en una **escala de 0 a 1** con semáforo, fácil de leer:

### Cómo leer el semáforo NDVI

| Rango | Estado | Qué puede estar pasando |
|-------|--------|-------------------------|
| ≥ 0.70 | 🟢 **Excelente** | Cultivo frondoso, en plenitud |
| ≥ 0.50 | 🟢 **Saludable** | Todo normal |
| ≥ 0.30 | 🟡 **Estrés moderado** | Revisar nutrientes, plagas o agua |
| ≥ 0.20 | 🟠 **Estrés severo** | Problema serio: actuar ya |
| < 0.20 | 🔴 **Crítico** | Vegetación casi nula; posible pérdida |

### Cómo leer el estado hídrico (NDWI)

| Rango | Estado |
|-------|--------|
| ≥ 0.40 | 🔵 Bien hidratado |
| ≥ 0.20 | 🔵 Hidratación normal |
| ≥ 0.10 | 🟡 Estrés hídrico leve |
| ≥ 0 | 🟠 Estrés hídrico moderado |
| < 0 | 🔴 Sequía severa |

> 🛰️ **Ejemplo**: Luis mira su parcela de maíz y ve NDVI 0.62 (saludable) pero NDWI 0.05 (estrés hídrico moderado). La planta aún se ve bien, **pero ya está empezando a pasar sed**. En lugar de esperar a ver las hojas rizadas al mediodía, aumenta el riego esa misma semana y evita la caída de rendimiento.

### Recomendaciones automáticas

Además del semáforo, la plataforma genera recomendaciones según los índices, por ejemplo:

- ⚠️ *NDVI bajo*: revisar nutrientes del suelo y posible plaga.
- 💧 *NDWI bajo*: estrés hídrico detectado, aumentar riego.
- 🌿 *NDVI muy alto*: posible exceso de nitrógeno.

Son avisos orientativos — tu criterio (o el de tu técnico) siempre manda.

### Histórico de 30 días

La sección muestra la **evolución de los índices en el último mes**, para distinguir un mal día de una tendencia preocupante. Una curva que baja sostenidamente es una alerta silenciosa; un valle que se recupera tras llover es solo clima.

## Análisis (menú → Análisis)

El módulo de Análisis te da **perspectiva de largo plazo** de tu actividad:

- Tendencias de parcelas registradas, cultivos, superficie.
- Evolución de tus indicadores a lo largo del tiempo.
- Comparativas entre tus parcelas.

### Exportación de reportes

Una de las funciones más valoradas:

- **CSV** — para abrir en hoja de cálculo y hacer tus propios cálculos.
- **Excel** — listo para el cliente o la cooperativa.
- **PDF** — reporte presentable para banco, asesoría o socio.

> 📊 **Ejemplo**: Rosa entrega mensualmente a su cooperativa un reporte de la finca. Antes armaba tablas a mano; ahora exporta el PDF desde Análisis y lo adjunta al correo. Diez minutos de trabajo ahorrados al mes, con datos verificables.

> 💡 La exportación completa de reportes y el análisis avanzado están incluidos en los planes **Pro y Empresarial**. En el Gratuito puedes explorar las visualizaciones principales.

## Relación con los otros módulos

- Si NDWI marca sequía, revisa [Agua y Riego](04-clima-y-riego.md) para cuadrar el plan de riego.
- Si el NDVI cae, [Conservación de Suelos](06-suelos-y-plan-territorial.md) te ayuda a descartar erosión como causa.

---

**Siguiente:** [6. Conservación de Suelos y Plan Territorial →](06-suelos-y-plan-territorial.md)
