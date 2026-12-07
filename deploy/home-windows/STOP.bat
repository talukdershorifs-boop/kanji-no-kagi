@echo off
cd /d "%~dp0"
docker compose --profile cloudflare down
echo Stopped. (Your data is kept in the Docker volume.)
pause
