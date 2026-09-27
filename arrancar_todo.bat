@echo off
title AGRICULTURAL PLATFORM - START ALL
color 0A
set ROOT=C:\Users\Administrador\Desktop\desarrollo\Proyecto

echo Starting all services...

start "Climate:8001" cmd /k "cd /d %ROOT%\services\ms-climate && .venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8001"
timeout /t 2 /nobreak >nul

start "ET:8011" cmd /k "cd /d %ROOT%\services\ms-evapotranspiration && .venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8011"
timeout /t 2 /nobreak >nul

start "Hydro:8004" cmd /k "cd /d %ROOT%\services\ms-hydrology && .venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8004"
timeout /t 2 /nobreak >nul

start "Soil:8003" cmd /k "cd /d %ROOT%\services\ms-soil && .venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8003"
timeout /t 2 /nobreak >nul

start "Gateway:3000" cmd /k "cd /d %ROOT%\services\api-gateway && npm run start:dev"
timeout /t 5 /nobreak >nul

start "Advisory:3012" cmd /k "cd /d %ROOT%\services\ms-advisory && npm run start:dev"
timeout /t 3 /nobreak >nul

start "Knowledge:3014" cmd /k "cd /d %ROOT%\services\ms-knowledge && npm run start:dev"
timeout /t 3 /nobreak >nul

start "CropHealth:8014" cmd /k "cd /d %ROOT%\services\ms-crop-health && .venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8014"
timeout /t 3 /nobreak >nul

start "Planning:8015" cmd /k "cd /d %ROOT%\services\ms-planning && .venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8015"
timeout /t 3 /nobreak >nul

start "Forecast:8013" cmd /k "cd /d %ROOT%\services\ms-forecast && .venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8013"
timeout /t 3 /nobreak >nul

start "Erosion:8012" cmd /k "cd /d %ROOT%\services\ms-erosion && .venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8012"
timeout /t 3 /nobreak >nul

start "Stats:8005" cmd /k "cd /d %ROOT%\services\ms-stats && .venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8005"
timeout /t 3 /nobreak >nul

start "Frontend:5173" cmd /k "cd /d %ROOT%\apps\web && npm run dev"

echo.
echo All services launched.
echo Frontend:  http://localhost:5173
echo Gateway:   http://localhost:3000
echo Climate:   http://localhost:8001
echo ET:        http://localhost:8011
echo Hydrology: http://localhost:8004
echo Soil:      http://localhost:8003
echo Advisory:  http://localhost:3012
echo Knowledge: http://localhost:3014
echo CropHealth: http://localhost:8014
echo.
echo Login: daniel@agriplatform.com / Daniel.123
