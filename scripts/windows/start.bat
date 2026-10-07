@echo off
echo ========================================
echo  AGRICULTURAL PLATFORM - STARTUP
echo ========================================
echo.

echo [1/4] Starting API Gateway (port 3000)...
cd /d "%~dp0..\..\services\api-gateway"
start "API Gateway" cmd /k "npm run start:dev"
timeout /t 3 /nobreak >nul

echo [2/4] Starting Climate Service (port 8001)...
cd /d "%~dp0..\..\services\ms-climate"
start "Climate Service" cmd /k "uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload"
timeout /t 2 /nobreak >nul

echo [3/4] Starting Evapotranspiration Service (port 8011)...
cd /d "%~dp0..\..\services\ms-evapotranspiration"
start "ET Service" cmd /k "uvicorn app.main:app --host 0.0.0.0 --port 8011 --reload"
timeout /t 2 /nobreak >nul

echo [4/4] Starting Hydrology Service (port 8004)...
cd /d "%~dp0..\..\services\ms-hydrology"
start "Hydrology Service" cmd /k "uvicorn app.main:app --host 0.0.0.0 --port 8004 --reload"
timeout /t 2 /nobreak >nul

echo.
echo ========================================
echo  ALL SERVICES STARTED!
echo ========================================
echo.
echo  API Gateway:          http://localhost:3000
echo  Climate Service:      http://localhost:8001
echo  ET Service:           http://localhost:8011
echo  Hydrology Service:    http://localhost:8004
echo  Frontend:             http://localhost:5173
echo.
echo  Test User: daniel@agriplatform.com / Daniel.123
echo.

cd /d "%~dp0..\..\apps\web"
echo Starting Frontend...
npm run dev
