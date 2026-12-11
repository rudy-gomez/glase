# Ejecuta la prueba de carga EQ-01 contra producción y guarda el reporte como evidencia.
#
#   .\pruebas\carga\correr-eq01.ps1 -Nombre despues-cache     (completa: 9 min, 2 000 usuarios)
#   .\pruebas\carga\correr-eq01.ps1 -Demo -Nombre demo         (en vivo: 50 s, 50 usuarios)
#
# Mientras corre, el panel en vivo de k6 se ve en http://localhost:5665
# La contraseña se lee de .secretos\produccion.env (no está en el repositorio) y no se muestra.
param(
  [string]$Nombre = "resultado",
  [string]$Url = "https://glase-web.yellowbeach-f5becf0a.chilecentral.azurecontainerapps.io",
  [switch]$Demo
)

$raiz = Resolve-Path "$PSScriptRoot\..\.."
$secretos = Get-Content "$raiz\.secretos\produccion.env" | Where-Object { $_ -match '^SEED_CLAVE_ADMIN=' }
$clave = ($secretos -split '=', 2)[1]

$env:K6_WEB_DASHBOARD = "true"
$env:K6_WEB_DASHBOARD_OPEN = "true"
$env:K6_WEB_DASHBOARD_EXPORT = "$raiz\docs\evidencias\k6-eq01-$Nombre.html"

$env:DEMO = if ($Demo) { "1" } else { "" }

& "C:\Program Files\k6\k6.exe" run `
  --summary-export "$raiz\docs\evidencias\k6-eq01-$Nombre.json" `
  -e URL=$Url -e EMAIL=maria@dulce.pe -e CLAVE=$clave `
  "$raiz\pruebas\carga\eq01-rendimiento.js"

Write-Host ""
Write-Host "Reporte guardado en docs\evidencias\k6-eq01-$Nombre.html"
