param(
    [Parameter(Mandatory = $true)]
    [string]$Path
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $Path)) {
    throw "No existe el archivo: $Path"
}

$hash = Get-FileHash $Path -Algorithm SHA256
$line = "{0} *{1}" -f $hash.Hash.ToLowerInvariant(), (Split-Path $Path -Leaf)

Write-Host $line
