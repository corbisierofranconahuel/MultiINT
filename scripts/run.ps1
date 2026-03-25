$ErrorActionPreference = "Stop"

if (-not (Test-Path ".venv")) {
    throw "No existe .venv. Ejecuta primero .\scripts\install.ps1"
}

$configPath = "config\local_settings.json"
$defaultHost = "127.0.0.1"
$defaultPort = "8700"

if (Test-Path $configPath) {
    try {
        $config = Get-Content $configPath -Raw | ConvertFrom-Json
        $env:INTEL_HOST = if ($config.host) { [string]$config.host } else { $defaultHost }
        $env:INTEL_PORT = if ($config.port) { [string]$config.port } else { $defaultPort }
    } catch {
        $env:INTEL_HOST = $defaultHost
        $env:INTEL_PORT = $defaultPort
    }
} else {
    $env:INTEL_HOST = $defaultHost
    $env:INTEL_PORT = $defaultPort
}

Write-Host "Iniciando INTEL Platform en http://$env:INTEL_HOST`:$env:INTEL_PORT"
.\.venv\Scripts\uvicorn.exe app.main:app --app-dir backend --host $env:INTEL_HOST --port $env:INTEL_PORT --reload
