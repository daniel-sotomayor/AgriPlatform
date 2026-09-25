@echo off
cd /d C:\Users\Administrador\Desktop\desarrollo\Proyecto\services\ms-evapotranspiration
.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8011
