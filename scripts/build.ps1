$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

if (-not (Test-Path ".venv")) {
    throw "No existe .venv. Ejecuta primero .\scripts\install.ps1"
}

$python = ".\.venv\Scripts\python.exe"

Write-Host "[1/4] Instalando dependencias de build..."
& $python -m pip install -r backend\requirements.txt -r requirements-build.txt
if ($LASTEXITCODE -ne 0) {
    throw "No se pudieron instalar las dependencias de build."
}

Write-Host "[2/4] Limpiando builds anteriores..."
Remove-Item -Recurse -Force dist, build -ErrorAction SilentlyContinue

Write-Host "[3/4] Construyendo launcher con PyInstaller..."
& $python -m PyInstaller --noconfirm --clean MultiINT.spec
if ($LASTEXITCODE -ne 0) {
    throw "Fallo la construccion con PyInstaller."
}

Write-Host "[4/4] Build completado."
Write-Host "Salida: dist\\MultiINT\\MultiINT.exe"
Write-Host "Siguiente paso: compilar installer\\MultiINT.iss con Inno Setup."
