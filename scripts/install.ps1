$ErrorActionPreference = "Stop"

function Invoke-Checked {
    param(
        [Parameter(Mandatory = $true)]
        [string]$Command,
        [Parameter(Mandatory = $true)]
        [string[]]$Arguments
    )

    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "Fallo al ejecutar: $Command $($Arguments -join ' ')"
    }
}

Write-Host "[1/4] Verificando Python..."
$pythonCmd = Get-Command python -ErrorAction SilentlyContinue
if (-not $pythonCmd) {
    throw "Python no encontrado. Instala Python 3.11+ y marca 'Add Python to PATH'."
}

Write-Host "[2/4] Creando entorno virtual..."
if (-not (Test-Path ".venv")) {
    Invoke-Checked -Command "python" -Arguments @("-m", "venv", ".venv")
}

Write-Host "[3/4] Instalando dependencias..."
$venvPython = ".\.venv\Scripts\python.exe"

# Algunos entornos crean venv sin pip. Se intenta inicializar pip de forma explícita.
$pipReady = $true
try {
    & $venvPython -m pip --version *> $null
    if ($LASTEXITCODE -ne 0) {
        $pipReady = $false
    }
} catch {
    $pipReady = $false
}

if (-not $pipReady) {
    Write-Host "pip no detectado en .venv. Inicializando con ensurepip..."
    Invoke-Checked -Command $venvPython -Arguments @("-m", "ensurepip", "--upgrade")
}

Invoke-Checked -Command $venvPython -Arguments @("-m", "pip", "install", "--upgrade", "pip")
Invoke-Checked -Command $venvPython -Arguments @("-m", "pip", "install", "-r", "backend\\requirements.txt")

Write-Host "[4/4] Instalacion finalizada."
Write-Host "Ejecuta .\scripts\run.ps1 para iniciar la plataforma."
