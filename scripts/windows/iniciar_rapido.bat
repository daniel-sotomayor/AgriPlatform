@echo off
title AGRICULTURAL PLATFORM - QUICK START
color 0B

echo.
echo  ==========================================
echo   PLATAFORMA AGRICOLA - INICIO RAPIDO
echo  ==========================================
echo.
echo  Iniciando servicios...
echo.

:: Start API Gateway
echo [1/4] API Gateway (Puerto 3000)...
start "API-GW" cmd /k "cd /d %~dp0..\..\services\api-gateway && npm run start:dev"
timeout /t 4 /nobreak >nul

:: Start ET Service  
echo [2/4] Evapotranspiracion (Puerto 8011)...
start "ET-Service" cmd /k "cd /d %~dp0..\..\services\ms-evapotranspiration && python -m uvicorn app.main:app --host 0.0.0.0 --port 8011 --reload"
timeout /t 2 /nobreak >nul

:: Start Hydrology
echo [3/4] Hidrologia (Puerto 8004)...
start "Hydrology" cmd /k "cd /d %~dp0..\..\services\ms-hydrology && python -m uvicorn app.main:app --host 0.0.0.0 --port 8004 --reload"
timeout /t 2 /nobreak >nul

:: Start Frontend
echo [4/4] Frontend (Puerto 5173)...
start "Frontend" cmd /k "cd /d %~dp0..\..\apps\web && npm run dev"

echo.
echo  ==========================================
echo   SERVICIOS INICIADOS
echo  ==========================================
echo.
echo  URL: http://localhost:5173
echo  Usuario: daniel@agriplatform.com
echo  Clave: Daniel.123
echo.
pause
