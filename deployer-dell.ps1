<#
.SYNOPSIS
  Compile l'application GT Logistics — Réunions & Pilotage et synchronise automatiquement `dist/`
  vers le partage réseau CasaOS (\\192.168.1.171\pb_public_reunions) sans SSH.
#>
param(
  [string]$PartageReseau = "\\192.168.1.171\pb_public_reunions"
)

Write-Host "1/2 Compilation de production (npm run build)..." -ForegroundColor Cyan
npm run build
if ($LASTEXITCODE -ne 0) {
  Write-Error "Échec de la compilation."
  exit 1
}

if (-not (Test-Path $PartageReseau)) {
  Write-Warning "Le partage réseau $PartageReseau n'est pas encore accessible."
  Write-Host "Dans CasaOS -> Files -> /DATA/AppData/gt-reunions-pocketbase -> clic droit sur 'pb_public' -> Partager (Share) sous le nom 'pb_public_reunions', puis relancez 'npm run deploy'." -ForegroundColor Yellow
  exit 1
}

Write-Host "2/2 Synchronisation automatique vers $PartageReseau..." -ForegroundColor Cyan
robocopy "dist" "$PartageReseau" /MIR /NFL /NDL /NJH /NJS /NC /NS

if ($LASTEXITCODE -le 7) {
  Write-Host "Déploiement réussi ! Ouvrez http://192.168.1.171:8091/" -ForegroundColor Green
  exit 0
} else {
  Write-Error "Erreur lors de la copie vers $PartageReseau (code $LASTEXITCODE)."
  exit 1
}
