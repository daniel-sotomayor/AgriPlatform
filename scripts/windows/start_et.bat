@echo off
cd /d "%~dp0..\..\services\ms-evapotranspiration"
.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8011
