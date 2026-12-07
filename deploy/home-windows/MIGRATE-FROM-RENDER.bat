@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ==== Copy all data from Render to this PC ====
echo Render Dashboard ^> nihongo-global-db ^> Connect ^> "External Database URL" (copy it).
echo Do this BEFORE the free Render database is deleted.
echo.
set /p RURL=Paste External Database URL here:
if "%RURL%"=="" ( echo Nothing pasted. & pause & exit /b 1 )
if not exist backups mkdir backups
echo [1/3] Downloading data from Render...
docker run --rm -e PGSSLMODE=require postgres:16-alpine pg_dump "%RURL%" --no-owner --no-acl > backups\render-dump.sql
if errorlevel 1 ( echo [!] Download failed. Check the URL. & pause & exit /b 1 )
echo [2/3] Starting the local database only...
docker compose up -d db
timeout /t 15 >nul
docker compose stop api >nul 2>&1
echo [3/3] Importing...
docker compose exec -T db psql -U nihongo -d nihongo -v ON_ERROR_STOP=0 < backups\render-dump.sql
docker compose up -d --build
echo.
echo Done. Users, classes, bookings and payments are now on this PC.
echo Note: everyone must log in once again (new server secret). Passwords stay the same.
pause
