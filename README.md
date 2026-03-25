# INTEL Platform (MVP)

Plataforma modular de inteligencia de fuentes abiertas para uso legal, ètico y profesional en entornos Windows 10/11.

## Objetivo
Construir una base tecnica para integrar:
- IMINT (Image Intelligence)
- GEOINT (Geospatial Intelligence)
- CYBINT (Cyber Intelligence / OSINT digital)
- SOCMINT (Social Media Intelligence)
- Threat Intel Monitoring

## Estado actual
Capacidades implementadas en esta version:
- IMINT
- GEOINT
- CYBINT
- SOCMINT
- Threat Intel Monitoring

Endpoints principales:
- `GET /api/intel/sources`
- `GET /api/intel/sources?module=geoint`
- `GET /api/intel/threat-widgets`
- `GET /api/settings`
- `POST /api/settings`

## Stack
- Backend: FastAPI (Python)
- Frontend: HTML/CSS/JS servido por FastAPI
- Ejecucion local: `http://127.0.0.1:8700`
- Instalacion: scripts PowerShell (`scripts/install.ps1`, `scripts/run.ps1`)
- Distribucion Windows: `PyInstaller` + `Inno Setup`

## Puesta en marcha
1. Abrir PowerShell en `C:\MultiINT`
2. Ejecutar:
   ```powershell
   Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
   .\scripts\install.ps1
   .\scripts\run.ps1
   ```
3. Abrir el navegador en `http://127.0.0.1:8700`

## Distribucion Open Source
La idea de distribucion de este proyecto es abierta y transparente:
- codigo fuente en GitHub
- script de build reproducible
- instalador auditable
- ejecutable local que abre automaticamente el navegador en `127.0.0.1:PUERTO`
- binarios publicados en GitHub Releases, no dentro del repo

Esto permite reducir dudas de seguridad porque cualquier persona puede revisar:
- el codigo fuente
- el proceso de empaquetado
- el script del instalador

Documentacion de release:
- `docs/GITHUB_RELEASE.md`

## Modo instalador
La version instalable para Windows sigue este flujo:
1. `MultiINT.exe` inicia el backend local
2. espera a que la API este disponible
3. abre automaticamente el navegador predeterminado en localhost

No depende de que el usuario instale Python manualmente.
Las dependencias Python quedan empaquetadas dentro de la aplicacion.

Nota:
- OCR con `Tesseract` puede seguir siendo opcional hasta que se decida si se empaqueta tambien ese binario en una version posterior.

## Build de distribucion
### Requisitos para construir
- Python y entorno `.venv`
- dependencias de `backend/requirements.txt`
- dependencias de `requirements-build.txt`
- Inno Setup si quieres generar el instalador final

### Build del ejecutable
```powershell
.\scripts\build.ps1
```

Salida esperada:
- `dist\MultiINT\MultiINT.exe`

### Build del instalador
Compilar el archivo:
- `installer\MultiINT.iss`

Salida esperada:
- `dist-installer\MultiINT-Setup.exe`

## Rutas en modo desarrollo e instalado
- En desarrollo, la configuracion sigue en `config/local_settings.json`
- En modo instalado/empaquetado, la configuracion se guarda en:
  - `%LOCALAPPDATA%\MultiINT\config\local_settings.json`

Archivo de ejemplo:
- `config/local_settings.example.json`

Esto evita problemas de permisos dentro de `Program Files` o del directorio del ejecutable.

## Licencia
Este proyecto se distribuye bajo licencia `MIT`.

Archivo:
- `LICENSE`

## Uso responsable
Este proyecto no debe usarse para intrusion, persecucion ideologica ni daño a terceros.

Todo despliegue debe cumplir:
- Legislacion local vigente
- Politicas de uso aceptable y privacidad
- Principio de minimizacion de datos
- Trazabilidad y auditoria interna

## Guia de modulos
### IMINT
Analisis de imagenes: metadatos, OCR opcional y deteccion visual basica.

### GEOINT
Mapa interactivo con capas y marcadores. Acepta coordenadas decimales, DMS, direcciones, lugares y eventos live.

### CYBINT
Inteligencia cibernetica defensiva con feeds OSINT como CISA KEV, URLhaus y OpenPhish.

### SOCMINT
Analisis de narrativas y actividad social con enfoque OSINT y busqueda de perfiles.

### CYBINT y SOCMINT
Exploracion de señales tempranas y eventos desde fuentes abiertas con enfoque legal y preventivo.

### Threat Intel Monitoring
Panel pasivo con widgets y feeds en tiempo real. No requiere consultas ni pipeline.

## Funciones operativas
- Bitacora exportable por sesion con modulo, consulta, hora y fuentes usadas
- Indicadores de estado para la API local y widgets de threat intel
- Configuracion local persistente para host, puerto, refresco, idioma, rutas y modulos activos
- Exportacion de bitacora en JSON y CSV

## Configuracion local
La configuracion se guarda en `config/local_settings.json`.
El script `scripts/run.ps1` toma el host y el puerto desde ese archivo si existe.

Parametros disponibles:
- `host`
- `port`
- `refresh_interval_sec`
- `language`
- `workspace_root`
- `export_root`
- `enabled_modules`

## Creditos
Autor: Franco Nahuel Corbisiero

Este credito debe mantenerse en el codigo, el instalador y las futuras distribuciones.
