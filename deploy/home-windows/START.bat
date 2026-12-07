@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist ".env" (
  echo [!] .env file not found. Copy .env.example to .env and fill it in first.
  pause & exit /b 1
)
echo Starting Nihongo Global server...
docker compose up -d --build
if errorlevel 1 ( echo [!] Docker Desktop is not running? Open Docker Desktop and try again. & pause & exit /b 1 )
findstr /b "CLOUDFLARE_TUNNEL_TOKEN=." .env >nul && docker compose --profile cloudflare up -d
timeout /t 5 >nul
powershell -NoProfile -Command "try{(Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8787/api/health).Content}catch{'API not ready yet - wait 30s and open http://127.0.0.1:8787/api/health'}"
echo.
echo OK. Local API: http://127.0.0.1:8787/api/health
pause
