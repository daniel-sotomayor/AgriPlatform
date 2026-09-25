# INICIO RÁPIDO - Windows 10

## Requisitos
- Node.js 18+ → https://nodejs.org/
- Python 3.9+ → https://python.org/ (marcar "Add to PATH")

## Instalación (1 vez)

```bash
# 1. Entrar a la carpeta del proyecto
cd C:\Users\Administrador\Desktop\desarrollo\Proyecto

# 2. Instalar dependencias API Gateway
cd services\api-gateway && npm install && cd ..\..

# 3. Instalar dependencias Frontend
cd apps\web && npm install && cd ..\..

# 4. Instalar dependencias Python ET
cd services\ms-evapotranspiration
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
cd ..\..

# 5. Instalar dependencias Python Hydrology
cd services\ms-hydrology
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
cd ..\..
```

## Ejecutar

```bash
# Doble clic en:
iniciar.bat
```

## URLs

| Servicio | URL |
|----------|-----|
| **Frontend** | http://localhost:5173 |
| API Gateway | http://localhost:3000 |
| ET Service | http://localhost:8011 |
| Hydrology | http://localhost:8004 |

## Login

- **Email:** daniel@agriplatform.com
- **Clave:** Daniel.123

## Módulo de Agua (5 pestañas)

1. **Calculadora FAO-56** - Calcular ET0 y ETc
2. **Calendario de Riego** - Programar riegos
3. **Balance Hídrico** - Ver consumo de agua
4. **Alertas** - Notificaciones de riego
5. **Caudales de Ríos** - Datos USGS
