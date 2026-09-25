@echo off
title TEST - MODULO DE AGUA
color 0D

echo.
echo  ==========================================
echo   TEST - MODULO DE AGUA Y RIEGO
echo  ==========================================
echo.

echo Verificando servicios...
echo.

:: Test API Gateway
echo [1/5] API Gateway (Puerto 3000)...
curl -s http://localhost:3000/api/v1/health >nul 2>nul
if %ERRORLEVEL% equ 0 (
    echo   [OK] API Gateway funcionando
) else (
    echo   [WARN] API Gateway no detectado
)

:: Test ET Service
echo [2/5] Evapotranspiracion (Puerto 8011)...
curl -s http://localhost:8011/ >nul 2>nul
if %ERRORLEVEL% equ 0 (
    echo   [OK] ET Service funcionando
) else (
    echo   [WARN] ET Service no detectado
)

:: Test Hydrology
echo [3/5] Hidrologia (Puerto 8004)...
curl -s http://localhost:8004/ >nul 2>nul
if %ERRORLEVEL% equ 0 (
    echo   [OK] Hydrology funcionando
) else (
    echo   [WARN] Hydrology no detectado
)

:: Test ET0 Calculation
echo [4/5] Test calculo ET0 FAO-56...
curl -s -X POST http://localhost:8011/api/v1/et0 -H "Content-Type: application/json" -d "{\"temperature\":28,\"humidity\":70,\"solar_radiation\":20,\"wind_speed\":2,\"wind_height\":2,\"altitude_m\":100}" 2>nul | findstr "et0_mm_day" >nul
if %ERRORLEVEL% equ 0 (
    echo   [OK] Calculo ET0 funcionando
) else (
    echo   [WARN] ET0 no disponible
)

:: Test Crops
echo [5/5] Test lista de cultivos...
curl -s http://localhost:8011/api/v1/crops 2>nul | findstr "maiz" >nul
if %ERRORLEVEL% equ 0 (
    echo   [OK] Lista de cultivos disponible
) else (
    echo   [WARN] Cultivos no disponibles
)

echo.
echo  ==========================================
echo   CREDENCIALES DE ACCESO
echo  ==========================================
echo.
echo  Email:    daniel@agriplatform.com
echo  Clave:    Daniel.123
echo  Rol:      Agricultor
echo.
echo  URL Frontend: http://localhost:5173
echo.
echo  ==========================================
echo   PRODUCTOS DEL MODULO DE AGUA
echo  ==========================================
echo.
echo  1.1 Calculo de necesidades de riego
echo      - Calculadora FAO-56 Penman-Monteith
echo      - Calendario de riego multi-dia
echo.
echo  1.2 Alertas de riego
echo      - Humedad del suelo
echo      - Temperatura y viento
echo      - Pronostico de lluvia
echo.
echo  1.3 Estimacion de volumen
echo      - litros/m2
echo      - litros/hectarea
echo      - metros cubicos/hectarea
echo.
echo  1.4 Caudal multitemporal
echo      - Datos historicos USGS
echo      - Clasificacion para riego
echo      - Proyecciones futuras
echo.
pause
