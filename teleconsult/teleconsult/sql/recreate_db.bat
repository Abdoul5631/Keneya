@echo off
REM Recree la base Keneya (MySQL doit etre demarre)
set MYSQL="C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe"
if not exist %MYSQL% set MYSQL="C:\xampp\mysql\bin\mysql.exe"

echo.
echo === Keneya : recreation base teleconsultation ===
echo.

%MYSQL% -u root -p < "%~dp0init_teleconsultation.sql"
if errorlevel 1 (
  echo ERREUR SQL. Verifiez que MySQL est demarre et le mot de passe root.
  pause
  exit /b 1
)

echo.
echo SQL OK. Lancez ensuite dans teleconsult\teleconsult :
echo   python manage.py migrate
echo   python manage.py init_keneya_data --with-demo
echo.
pause
