# 1. ¿Qué es AgriPlatform?

## La idea en una frase

**AgriPlatform es una plataforma de datos abiertos para la agricultura**: reúne clima, riego, suelos, salud de cultivos y alertas en una sola herramienta web, para que dejes de tomar decisiones a ciegas y empieces a decidir con datos.

## El problema que resuelve

Casi todos los productores conocemos la escena: el pronóstico del celular dice "lluvia" y no llueve; se riega "por si acaso" y se gasta agua de más; una helada sorprende porque nadie avisó; los cuadernos de campo están en la finca, la información del satélite está en otra app y la del suelo en un PDF que nadie encuentra.

El campo produce muchísimos datos —lluvia, temperatura, humedad, vegetación, suelo— pero están dispersos en sitios distintos, difíciles de entender y muchas veces caros. **AgriPlatform junta todo eso y te lo muestra en un lenguaje que se entiende.**

## ¿Para quién es?

- **Productores pequeños y medianos**: si tienes unas cuantas parcelas y quieres cuidar el agua y anticiparte al clima, el plan Gratuito te sirve para empezar hoy.
- **Técnicos agrícolos y consultoras**: necesitas monitorear varias fincas, generar reportes para tus clientes y planificar a escala — el plan Pro y Empresarial están hechos para ti.
- **Cooperativas y equipos**: cuando varias personas deben trabajar sobre las mismas parcelas con roles y permisos, el plan Empresarial habilita el trabajo en equipo.
- **Cualquier persona curiosa del tema**: puedes crear una cuenta gratis, explorar y aprender sin compromiso.

## ¿Qué ofrece? (El tour rápido)

Al entrar a la plataforma encontrarás:

1. **Dashboard** — tu resumen del día: clima, alertas y estado de cada parcela de un vistazo.
2. **Mis Parcelas** — dibujas tus predios sobre imagen satélite de alta resolución y registras suelo, cultivo y tipo de riego.
3. **Agua y Riego** — calculadora de riego con el método FAO-56 (el estándar internacional), calendario de riego, balance hídrico y caudales de ríos cercanos.
4. **Pronósticos** — pronóstico extendido hasta 16 días calculado para las coordenadas exactas de tu parcela.
5. **Salud de Cultivos** — índices satelitales NDVI y NDWI (de la misión Sentinel-2) que te dicen cómo está tu vegetación y si hay estrés hídrico.
6. **Conservación de Suelos** — evaluación del riesgo de erosión y prácticas recomendadas según tu terreno.
7. **Plan Territorial** — zonificación multi-criterio para planificar el uso del suelo a escala de finca, vereda o municipio.
8. **Análisis** — tendencias de tu actividad con exportación a CSV, Excel y PDF.
9. **Alertas** — avisos en tiempo real de calor, heladas, viento y lluvias peligrosas.
10. **Noticias** — actualidad del sector agrícola dentro de la misma plataforma.

## ¿De dónde salen los datos?

Una de las mejores noticias de AgriPlatform: **la mayoría de datos son abiertos y gratuitos**, de fuentes científicas reconocidas. No inventamos números; consultamos:

- **Open-Meteo** y **NASA POWER** → clima actual, histórico y pronóstico.
- **Sentinel-2 (vía Earth Search de AWS)** → imágenes satelitales para los índices de vegetación.
- **SoilGrids (ISRIC)** → propiedades del suelo a escala mundial.
- **USGS** → caudales de ríos y estaciones hidrológicas.
- **Banco Mundial y FAO** → datos agrícolas y climáticos de referencia.

Solo enviamos **coordenadas geográficas** a estos servicios — nunca tu nombre, correo ni datos personales. Puedes verificar cada fuente desde la propia plataforma, en la sección "Fuentes de datos" de la [página de inicio](https://agriplatform-web.onrender.com).

## Beneficios: ¿qué gano con esto?

- **💧 Ahorras agua**: con la calculadora FAO-56 y el balance hídrico riegas lo que la planta realmente necesita, ni gota de más.
- **❄️ Te anticipas a las heladas y granizos**: las alertas llegan antes, no después del daño.
- **🛰️ Ves lo que el ojo no ve**: los índices satelitales detectan estrés hídrico o falta de nutrientes días antes de que se noten a simple vista.
- **📊 Decisiones con evidencia**: exporta reportes en PDF, CSV o Excel para tu asesor, tu banco o tu cooperativa.
- **💰 Baja la barrera de entrada**: el plan Gratuito es gratis para siempre, con hasta 3 parcelas — no necesitas tarjeta para probar.
- **🔒 Tus datos son tuyos**: puedes descargarlos o borrar tu cuenta cuando quieras.

## ¿Cómo está construido (para los curiosos)?

Por dentro, AgriPlatform es una arquitectura de **11 microservicios** (gateway, clima, riego, suelos, salud de cultivos, alertas, notificaciones, planificación, usuarios, pagos y más) con una interfaz web moderna. Eso significa que cada función crece de forma independiente y la plataforma puede escalar si mañana tienes 3 parcelas o 3,000.

No necesitas saber nada de esto para usarla — pero si eres desarrollador, el código está open en [GitHub](https://github.com/daniel-sotomayor/AgriPlatform).

## ¿Y el idioma y los dispositivos?

Todo está en **español**, y funciona tanto en **computadora como en celular** (diseño responsivo). Desde el campo, con buena conexión, también.

---

**Siguiente paso:** [2. Inicio rápido →](02-inicio-rapido.md)
