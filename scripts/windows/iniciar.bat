@echo off
title AGRICULTURAL PLATFORM - MODULO DE AGUA
color 0A

echo.
echo  ==========================================
echo   PLATAFORMA AGRICOLA - MODULO DE AGUA
echo  ==========================================
echo.

:: Check Python
where python >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Python no encontrado. Instala desde python.org
    pause
    exit /b 1
)

:: Check Node
where node >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Node.js no encontrado. Instala desde nodejs.org
    pause
    exit /b 1
)

echo [1/7] Verificando dependencias Node.js...
if not exist "node_modules" (
    call npm install
)

echo [2/7] Creando venv Evapotranspiracion...
if not exist "services\ms-evapotranspiration\.venv" (
    cd services\ms-evapotranspiration
    python -m venv .venv
    call .venv\Scripts\activate
    pip install -r requirements.txt
    cd ..\..
)

echo [3/7] Creando venv Hidrologia...
if not exist "services\ms-hydrology\.venv" (
    cd services\ms-hydrology
    python -m venv .venv
    call .venv\Scripts\activate
    pip install -r requirements.txt
    cd ..\..
)

echo [4/7] Creando venv Clima...
if not exist "services\ms-climate\.venv" (
    cd services\ms-climate
    python -m venv .venv
    call .venv\Scripts\activate
    pip install -r requirements.txt
    cd ..\..
)

echo.
echo [5/7] Iniciando servicios backend...
echo.

start "API-Gateway:3000" cmd /k "cd /d %~dp0..\..\services\api-gateway && npm run start:dev"
timeout /t 3 /nobreak >nul

start "Climate:8001" cmd /k "cd /d %~dp0..\..\services\ms-climate && .venv\Scripts\python -m uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload"
timeout /t 2 /nobreak >nul

start "ET-FAO56:8011" cmd /k "cd /d %~dp0..\..\services\ms-evapotranspiration && .venv\Scripts\python -m uvicorn app.main:app --host 0.0.0.0 --port 8011 --reload"
timeout /t 2 /nobreak >nul

start "Hydrology:8004" cmd /k "cd /d %~dp0..\..\services\ms-hydrology && .venv\Scripts\python -m uvicorn app.main:app --host 0.0.0.0 --port 8004 --reload"
timeout /t 2 /nobreak >nul

start "Advisory:3012" cmd /k "cd /d %~dp0..\..\services\ms-advisory && npm run start:dev"
timeout /t 2 /nobreak >nul

echo [6/7] Iniciando Frontend...
start "Frontend:5173" cmd /k "cd /d %~dp0..\..\apps\web && npm run dev"

echo [7/7] Listo!
echo.
echo  ==========================================
echo   SERVICIOS INICIADOS
echo  ==========================================
echo.
echo  Frontend:     http://localhost:5173
echo  API Gateway:  http://localhost:3000
echo  Climate:      http://localhost:8001
echo  ET FAO-56:    http://localhost:8011
echo  Hydrology:    http://localhost:8004
echo  Advisory:     http://localhost:3012
echo.
echo  Login: daniel@agriplatform.com / Daniel.123
echo.
pause
