@echo off
title Keneya - Demarrage
color 0A
echo.
echo  ================================================
echo   KENEYA - Demarrage de tous les serveurs
echo  ================================================
echo.

:: 0. Demarrer MySQL (XAMPP) si pas encore lance
echo [0/5] Demarrage MySQL...
tasklist /FI "IMAGENAME eq mysqld.exe" 2>nul | find /I "mysqld.exe" >nul
if errorlevel 1 (
    start "" "C:\xampp\mysql\bin\mysqld.exe" --defaults-file="C:\xampp\mysql\bin\my.ini"
    timeout /t 5 /nobreak >nul
    echo    OK - MySQL demarre
) else (
    echo    OK - MySQL deja en cours
)

:: 1. Tuer les anciens serveurs sur les ports utilises
echo [1/5] Nettoyage des anciens serveurs...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":8000 " ^| findstr "LISTENING"') do (
    taskkill /PID %%a /F >nul 2>&1
)
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":9000 " ^| findstr "LISTENING"') do (
    taskkill /PID %%a /F >nul 2>&1
)
echo    OK - Ports 8000 et 9000 liberes
timeout /t 2 /nobreak >nul

:: 2. Django
echo [2/5] Demarrage Django (port 8000)...
start "Django - Keneya" cmd /k "cd /d C:\Users\msi\Desktop\Keneya\teleconsult\teleconsult && .venv\Scripts\python.exe manage.py runserver"
timeout /t 4 /nobreak >nul
echo    OK

:: 3. PeerJS
echo [3/5] Demarrage PeerJS (port 9000)...
start "PeerJS" cmd /k "node C:\Users\msi\Desktop\Keneya\Frontend\materially-free-react-admin-template\node_modules\peer\dist\bin\peerjs.js --port 9000 --key peerjs --path /"
timeout /t 2 /nobreak >nul
echo    OK

:: 4. Vite dev (pour coder sur PC - port 3000)
echo [4/5] Demarrage Frontend dev (port 3000) + preview telephone (port 4173)...
start "Frontend DEV - Keneya" cmd /k "cd /d C:\Users\msi\Desktop\Keneya\Frontend\materially-free-react-admin-template && npm run dev"
start "Frontend PREVIEW - Keneya" cmd /k "cd /d C:\Users\msi\Desktop\Keneya\Frontend\materially-free-react-admin-template && npx vite preview"
timeout /t 6 /nobreak >nul
echo    OK

echo.
echo  ================================================
echo   Tous les serveurs sont lances !
echo.
echo   Sur ce PC :   http://localhost:3000
echo.
echo   Pour le telephone, lance le tunnel Cloudflare :
echo   C:\Users\msi\Desktop\Keneya\cloudflared.exe tunnel --url http://localhost:4173
echo.
echo   L'URL du telephone sera affichee dans ce terminal
echo  ================================================
echo.

:: Lancer le tunnel Cloudflare dans cette fenetre
echo [5/5] Lancement du tunnel Cloudflare (URL telephone ci-dessous)...
echo (L URL pour le telephone apparaitra en dessous - cherche la ligne "trycloudflare.com")
echo.
C:\Users\msi\Desktop\Keneya\cloudflared.exe tunnel --url http://localhost:4173

pause
