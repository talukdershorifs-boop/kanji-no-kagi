@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist backups mkdir backups
for /f %%i in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd-HHmm"') do set TS=%%i
docker compose exec -T db pg_dump -U nihongo -d nihongo --no-owner > "backups\nihongo-%TS%.sql"
if errorlevel 1 ( echo [!] Backup failed - is the server running? & exit /b 1 )
rem keep 30 days of backups
powershell -NoProfile -Command "Get-ChildItem backups\nihongo-*.sql | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-30) } | Remove-Item"
rem optional: copy to a cloud-synced folder (OneDrive / Google Drive) — set the path below
set CLOUD=%USERPROFILE%\OneDrive\NihongoGlobal-backups
if exist "%USERPROFILE%\OneDrive" ( if not exist "%CLOUD%" mkdir "%CLOUD%" & copy /y "backups\nihongo-%TS%.sql" "%CLOUD%\" >nul )
echo Backup saved: backups\nihongo-%TS%.sql
