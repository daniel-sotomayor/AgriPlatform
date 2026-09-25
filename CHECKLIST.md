# ✅ Checklist - Verificación del Sistema

## Antes de Empezar

- [ ] Node.js instalado (18+): `node --version`
- [ ] Python instalado (3.11+): `python --version`
- [ ] Docker Desktop instalado y corriendo
- [ ] Git instalado: `git --version`

---

## Instalación

- [ ] Repositorio clonado
- [ ] `npm install` ejecutado en raíz
- [ ] `npm install` ejecutado en `services/api-gateway`
- [ ] `npm install` ejecutado en `apps/web`
- [ ] Virtual environments creados para servicios Python
- [ ] `pip install` ejecutado en cada servicio Python

---

## Servicios Iniciados

Abrir 5 terminales y ejecutar:

### Terminal 1 - API Gateway
```bash
cd services\api-gateway
npm run start:dev
```
- [ ] Mensaje: "Nest application successfully started"
- [ ] Puerto 3000 activo

### Terminal 2 - Climate Service
```bash
cd services\ms-climate
venv\Scripts\activate
uvicorn app.main:app --port 8001 --reload
```
- [ ] Mensaje: "Uvicorn running on http://0.0.0.0:8001"
- [ ] Puerto 8001 activo

### Terminal 3 - ET Service
```bash
cd services\ms-evapotranspiration
venv\Scripts\activate
uvicorn app.main:app --port 8011 --reload
```
- [ ] Mensaje: "Uvicorn running on http://0.0.0.0:8011"
- [ ] Puerto 8011 activo

### Terminal 4 - Hydrology Service
```bash
cd services\ms-hydrology
venv\Scripts\activate
uvicorn app.main:app --port 8004 --reload
```
- [ ] Mensaje: "Uvicorn running on http://0.0.0.0:8004"
- [ ] Puerto 8004 activo

### Terminal 5 - Frontend
```bash
cd apps\web
npm run dev
```
- [ ] Mensaje: "Local: http://localhost:5173/"
- [ ] Puerto 5173 activo

---

## Verificación de Servicios

Abrir navegador y verificar:

| # | Servicio | URL | Estado Esperado |
|---|----------|-----|-----------------|
| 1 | Frontend | http://localhost:5173 | Página de login visible |
| 2 | API Gateway | http://localhost:3000/api/v1/health | JSON con status "ok" |
| 3 | Climate | http://localhost:8001 | JSON con agent_id |
| 4 | ET Service | http://localhost:8011 | JSON con agent_id |
| 5 | Hydrology | http://localhost:8004 | JSON con agent_id |

---

## Prueba de Login

1. [ ] Ir a http://localhost:5173
2. [ ] Hacer clic en "Daniel (Demo)" o ingresar:
   - Email: `daniel@agriplatform.com`
   - Contraseña: `Daniel.123`
3. [ ] Login exitoso - redirigir al dashboard

---

## Prueba del Módulo de Agua

### Calculadora FAO-56
1. [ ] Navegar a "Agua y Riego" → "Calculadora FAO-56"
2. [ ] Ingresar datos climáticos
3. [ ] Seleccionar cultivo (ej: Maíz)
4. [ ] Hacer clic en "Calcular"
5. [ ] Ver resultado ET₀ en mm/día

### Calendario de Riego
1. [ ] Navegar a "Calendario de Riego"
2. [ ] Seleccionar parcela y cultivo
3. [ ] Generar calendario
4. [ ] Ver programación de riego

### Balance Hídrico
1. [ ] Navegar a "Balance Hídrico"
2. [ ] Ver gráfico de balance
3. [ ] Verificar datos de entrada/salida

### Alertas de Riego
1. [ ] Navegar a "Alertas de Riego"
2. [ ] Verificar alertas activas
3. [ ] Ver tipos de alerta

### Caudales de Ríos
1. [ ] Navegar a "Caudales de Ríos"
2. [ ] Seleccionar un sitio (ej: Colorado)
3. [ ] Ver estadísticas de caudal
4. [ ] Ver clasificación para riego

---

## APIs Externas (Requieren Internet)

| API | Uso | Requiere Key |
|-----|-----|--------------|
| NASA POWER | Datos climáticos | No |
| Open-Meteo | Pronósticos | No |
| USGS Water Services | Caudales de ríos | No |

---

## Si Todo Funciona ✅

- [ ] Puedes hacer login con Daniel
- [ ] Puedes ver el dashboard
- [ ] Puedes calcular ET₀
- [ ] Puedes ver el calendario de riego
- [ ] Puedes ver alertas
- [ ] Puedes ver caudales de ríos

---

## Si Algo Falla ❌

1. Revisar logs en terminales
2. Verificar que todos los puertos están libres
3. Ejecutar `npm install` nuevamente
4. Verificar conexión a internet (para APIs externas)
5. Consultar `README.md` sección "Solución de Problemas"
