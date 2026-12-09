# Script de build et préparation déploiement Dell / CasaOS (aligné VGP)
$ErrorActionPreference = "Stop"

Write-Host "1/2 Build production GT Réunions & Pilotage..." -ForegroundColor Cyan
npm run lint
npm run build

Write-Host "2/2 Copie de dist/ vers pocketbase/pb_public/..." -ForegroundColor Cyan
New-Item -ItemType Directory -Force -Path "pocketbase\pb_public" | Out-Null
Remove-Item -Recurse -Force -ErrorAction SilentlyContinue "pocketbase\pb_public\*"
Copy-Item -Recurse -Force "dist\*" "pocketbase\pb_public\"

Write-Host "Build prêt dans pocketbase/pb_public/ pour déploiement sur le serveur Dell." -ForegroundColor Green
