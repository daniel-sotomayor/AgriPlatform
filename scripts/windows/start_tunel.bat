@echo off
"%LOCALAPPDATA%\cloudflared.exe" tunnel --url http://localhost:5173 > "%TEMP%\agri-tunnel.log" 2>&1
