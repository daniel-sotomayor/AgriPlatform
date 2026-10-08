# 7. Alertas y Notificaciones

De nada sirve tener todos los datos si te enteras cuando ya pasó el daño. Las alertas son la **voz de alerta temprana** de AgriPlatform: te avisan *antes* de que el clima golpee tu campo.

## ¿Qué tipos de alerta hay?

La plataforma vigila cuatro familias de fenómenos, directamente ligadas a tus parcelas:

| Tipo | Icono | Te avisa sobre |
|------|-------|----------------|
| **Calor** | 🔥 | Olas de calor y temperaturas extremas que estresan al cultivo y evaporan el agua |
| **Helada** | ❄️ | Noches frías que pueden quemar hojas y frutos sensibles |
| **Viento** | 💨 | Ráfagas fuertes que afectan pulverizaciones, invernaderos y cosecha |
| **Lluvia** | 🌧️ | Lluvias excesivas que provocan encharcamiento, erosión o enfermedades fúngicas |

## Niveles de severidad

No todas las alertas son iguales. Cada una llega con un nivel que te dice **qué tan urgente es**:

- 🔴 **Crítica**: alto impacto probable. Actúa ya o prepárate hoy mismo (ej.: helada fuerte esta noche).
- 🟠 **Advertencia**: condición peligrosa en camino. Merece atención y planificación (ej.: granizo probable mañana).
- 🔵 **Información**: dato relevante para tu monitoreo, sin acción urgente (ej.: cambio notable de temperatura).

## Dónde verlas

1. **Dashboard** — las alertas más importantes aparecen en tu resumen del día.
2. **Campana de notificaciones** — en la barra superior, con contador de no leídas.
3. **Menú → Alertas** — la bandeja completa, con filtros:
   - por severidad (crítica / advertencia / información),
   - por tipo (calor, helada, viento, lluvia),
   - por estado (leídas / no leídas).

> 🔔 **Ejemplo**: Martín tiene huertas sensibles. Anoche la plataforma le marcó una alerta **crítica de helada** para su zona entre las 2 y las 6 a. m. Él activó los aspersores de aspersión sobre el cultivo y colocó mantas en los lotes más bajos. A la mañana siguiente, sus vecinos perdieron brotes; el suyo, no. La alerta costó un par de horas de trabajo; no avisar, costó una cosecha.

## ¿Cómo se generan?

Las alertas nacen del cruce entre:

- el **pronóstico** de tu zona (Open-Meteo / NASA POWER),
- la **situación de tus parcelas** (cultivo, etapa, ubicación),
- **umbrales agronómicos** asociados al fenómeno (cuánto frío, calor, viento o lluvia ya es peligroso para cultivo).

La plataforma evalúa esas condiciones y te notifica cuando se cruzan los umbrales relevantes para *tu* operación, no para una región genérica.

## Buenas prácticas

- **Revisa la bandeja cada mañana**: es tu primer café con el campo.
- **No ignores las críticas**: si no puedes actuar, al menos avisa a alguien que pueda.
- **Mantén tus parcelas al día**: alertas precisas salen de polígonos y cultivos correctos.
- **Combina con [Salud de Cultivos](05-salud-cultivos-y-analisis.md)**: una alerta de calor seguida de una caída de NDWI es la señal clásica de estrés hídrico.

---

**Siguiente:** [8. Noticias y Ayuda →](08-noticias-y-ayuda.md)
