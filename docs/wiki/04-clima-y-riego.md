# 4. Clima, Pronósticos y Riego

Aquí es donde AgriPlatform se vuelve tu mejor asistente de campo: **te dice qué clima viene para tu parcela y cuánta agua necesita tu cultivo**, con base en estándares científicos y datos abiertos.

## Pronósticos (menú → Pronósticos)

### ¿Qué verás?

Al seleccionar una de tus parcelas, verás el pronóstico calculado **para sus coordenadas exactas**:

- Temperatura máxima y mínima de los próximos días.
- Probabilidad y cantidad de lluvia.
- Viento, humedad y sensación térmica.
- **Hasta 16 días de horizonte** (el plan Gratuito muestra 7 días; Pro y Empresarial llegan a los 16).

### ¿De dónde sale?

Dos fuentes complementarias, ambas gratuitas y abiertas:

- **Open-Meteo**: modelo de pronóstico de alta resolución, consultado en tiempo real.
- **NASA POWER**: datos climáticos de la NASA que sirven de referencia histórica y de respaldo.

La plataforma manda **solo las coordenadas** de tu parcela a estos servicios. Tu identidad no viaja con la consulta.

> 🌦️ **Ejemplo**: a Pedro le toca sembrar el lunes. El viernes abre Pronósticos, ve que el martes hay 18 mm de lluvia con 80% de probabilidad, y decide **aplazar el riego programado para el miércoles**. Con solo mirar el pronóstico se ahorra un riego completo de su lote.

### Tipos de clima que se muestran

Además del resumen por día, la plataforma destaca eventos relevantes: lluvias fuertes, viento, olas de calor y noches frías — los mismos fenómenos que disparan las [alertas](07-alertas-y-notificaciones.md).

## Agua y Riego (menú → Agua y Riego)

Esta es una de las secciones más potentes. Incluye cuatro herramientas:

### 1. Calculadora de riego FAO-56

La referencia mundial para calcular la necesidad hídrica de los cultivos. La calculadora toma:

- **Evapotranspiración (ET₀)** del día, derivada del clima de tu zona.
- **Coeficiente de cultivo (Kc)** según el cultivo y su etapa fenológica (siembra, crecimiento, madurez…).
- Resultado: **cuánta agua necesita tu cultivo hoy** (en milímetros o equivalente de riego).

No es "riega 20 minutos" al azar: es el cálculo que usan los ingenieros agrónomos, hecho automático.

> 💧 **Ejemplo**: a Ana le toca riego por goteo en su parcela de tomate. La calculadora le dice que la ET₀ del día es 5.2 mm y que, con su Kc de 1.1 en etapa de floración, necesita ~5.7 mm de agua. Conociendo el caudal de sus goteros, ella convierte eso a horas de bomba — y riega lo justo, ni más ni menos.

### 2. Calendario de riego

Vista planificada según el clima pronosticado: si mañana llueve 20 mm, el calendario lo descuenta y te muestra qué días conviene regar. Sirve para organizar la semana de trabajo del campo.

### 3. Balance hídrico

Compara **agua que entra** (lluvia, riego) contra **agua que sale** (evapotranspiración de la planta). Te muestra en qué situación está tu suelo: húmedo, equilibrado o deficitario. Es la brújula para no caer en el exceso ni en la sequía.

### 4. Caudales de ríos y estaciones

Si tu cultivo depende de un río o canal, la plataforma consulta estaciones hidrológicas (**USGS**) y te muestra el caudal disponible — útil para planificar riego por manto o riego gravitacional.

## Consejos para sacarle jugo

- **Mira el pronóstico antes de programar la semana**: un riego ahorrado por lluvia es dinero y agua ahorrados.
- **Combina calculadora + balance**: la calculadora te dice *cuánto* falta, el balance te dice *si realmente falta*.
- **En planes Pro y Empresarial** puedes profundizar con análisis avanzados y exportar los reportes de riego a PDF para tu asesoría o cooperativa.

## Relación con las alertas

Cuando el pronóstico detecta algo peligroso (helada, granizo, lluvia excesiva, calor extremo), no te enteras solo mirando el calendario: te llega una [alerta](07-alertas-y-notificaciones.md) con su nivel de severidad.

---

**Siguiente:** [5. Salud de Cultivos y Análisis →](05-salud-cultivos-y-analisis.md)
