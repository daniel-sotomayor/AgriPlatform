# 🚀 Inicio Rápido - Windows 10

## Prerrequisitos Mínimos

- [Node.js 18+](https://nodejs.org/)
- [Python 3.11+](https://python.org/)
- [Docker Desktop](https://docker.com/products/docker-desktop)

---

## Instalación Express (5 minutos)

### Paso 1: Instalar dependencias

```bash
# En la carpeta del proyecto
npm install
cd services\api-gateway && npm install && cd ..\..
cd apps\web && npm install && cd ..\..
```

### Paso 2: Instalar Python (si no está)

```bash
cd services\ms-evapotranspiration
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
cd ..\..

cd services\ms-hydrology
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
cd ..\..
```

### Paso 3: Ejecutar

Doble clic en `iniciar.bat`

---

## Usuario de Prueba

| Campo | Valor |
|-------|-------|
| Email | `daniel@agriplatform.com` |
| Contraseña | `Daniel.123` |

---

## URLs de Servicios

| Servicio | Puerto | URL |
|----------|--------|-----|
| Frontend | 5173 | http://localhost:5173 |
| API Gateway | 3000 | http://localhost:3000 |
| ET Service | 8011 | http://localhost:8011 |
| Hydrology | 8004 | http://localhost:8004 |

---

## Solución Rápida de Errores

| Error | Solución |
|-------|----------|
| Puerto en uso | `netstat -ano \| findstr :3000` y luego `taskkill /PID <PID> /F` |
| Module not found | `npm install` o `pip install -r requirements.txt` |
| Docker no inicia | Abrir Docker Desktop como Administrador |
| Login falla | Verificar email: `daniel@agriplatform.com` |

---

## Comandos Útiles

```bash
# Verificar servicios corriendo
curl http://localhost:3000/api/v1/health
curl http://localhost:8011
curl http://localhost:8004

# Detener todo (si usas Docker)
docker-compose down

# Ver logs
docker-compose logs -f
```
