# ============================================================
# KENEYA — Script de démarrage complet
# Exécuter avec : clic droit → "Exécuter avec PowerShell"
# ============================================================

$root = "C:\Users\msi\Desktop\Keneya"

Write-Host ""
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "  KENEYA — Démarrage des services" -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host ""

# ── 1. MySQL (XAMPP) ────────────────────────────────────────
Write-Host "[1/4] Démarrage MySQL..." -ForegroundColor Yellow
$mysql = Get-Process -Name "mysqld" -ErrorAction SilentlyContinue
if ($mysql) {
    Write-Host "  MySQL déjà actif." -ForegroundColor Green
} else {
    Start-Process -FilePath "C:\xampp\mysql\bin\mysqld.exe" `
        -ArgumentList "--defaults-file=C:\xampp\mysql\bin\my.ini" `
        -WindowStyle Hidden
    Start-Sleep -Seconds 3
    Write-Host "  MySQL démarré." -ForegroundColor Green
}

# ── 2. Django ───────────────────────────────────────────────
Write-Host "[2/4] Démarrage Django (port 8000)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList @(
    "-NoExit", "-Command",
    "Set-Location '$root\teleconsult\teleconsult'; " +
    "Write-Host 'Django en cours de démarrage...' -ForegroundColor Cyan; " +
    ".\.venv\Scripts\python.exe manage.py runserver 0.0.0.0:8000"
) -WindowStyle Normal

# ── 3. PeerJS (serveur de signalisation vidéo) ───────────────
Write-Host "[3/4] Démarrage PeerJS (port 9000)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList @(
    "-NoExit", "-Command",
    "Set-Location '$root\Frontend\materially-free-react-admin-template'; " +
    "Write-Host 'Serveur PeerJS en cours de démarrage...' -ForegroundColor Cyan; " +
    "npx peer --port 9000 --key peerjs --host 0.0.0.0"
) -WindowStyle Normal

# ── 4. Vite (Frontend React) ─────────────────────────────────
Write-Host "[4/4] Démarrage Vite / React (port 3000)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList @(
    "-NoExit", "-Command",
    "Set-Location '$root\Frontend\materially-free-react-admin-template'; " +
    "Write-Host 'Frontend Vite en cours de démarrage...' -ForegroundColor Cyan; " +
    "npm run dev"
) -WindowStyle Normal

Start-Sleep -Seconds 2

Write-Host ""
Write-Host "=========================================" -ForegroundColor Green
Write-Host "  Tous les services sont lancés !" -ForegroundColor Green
Write-Host "=========================================" -ForegroundColor Green
Write-Host ""
Write-Host "  Accès sur PC      : http://localhost:3000" -ForegroundColor White

# Afficher l'IP locale pour le téléphone
$ip = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -notlike "*Loopback*" -and $_.IPAddress -notlike "169.*" } | Select-Object -First 1).IPAddress
if ($ip) {
    Write-Host "  Accès téléphone   : http://${ip}:3000" -ForegroundColor White
    Write-Host "  API Django        : http://${ip}:8000/api" -ForegroundColor White
}
Write-Host ""
Write-Host "  Si le téléphone ne peut pas accéder au site :"
Write-Host "  → Vérifiez que votre routeur n'a pas l'isolation AP activée"
Write-Host "  → Ou connectez le PC à votre partage WiFi du téléphone"
Write-Host ""
Read-Host "Appuyez sur Entrée pour fermer"
