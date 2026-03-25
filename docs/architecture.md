# Arquitectura Inicial - INTEL Platform

## 1) Modelo de despliegue
- Instalacion local por usuario en Windows 10/11.
- Backend local FastAPI levantado en `127.0.0.1:8700`.
- GUI web local accesible por navegador.
- Evolucion posterior: empaquetar como instalador (`MSIX` o `Inno Setup`) que ejecute instalacion de runtime y cree accesos directos.

## 2) Capas
- Capa UI: `frontend/`
- Capa API: `backend/app/routers`
- Capa dominio: `backend/app/modules`
- Capa servicios: `backend/app/services.py`

## 3) Modulos funcionales
- IMINT: pipeline de analisis de imagen/video (deteccion, clasificacion, OCR)
- GEOINT: mapas, geocodificacion, analisis espacial, heatmaps
- CYBINT: correlacion OSINT tecnico (dominios, metadatos, leaks publicas)
- SOCMINT: analisis de narrativas, redes y comportamiento publico
- CYBINT y SOCMINT absorben consultas de extremismo, narrativa y riesgo en fuentes abiertas segun el caso.
- SIGINT: integracion con hardware autorizado y solo telemetria legal (roadmap)
- Threat Monitoring: modulo avanzado de correlacion multi-fuente (roadmap)

## 4) Cumplimiento y gobernanza
- RBAC y MFA para accesos
- Logs inmutables de auditoria
- Politicas de retencion y minimizacion de datos
- Reglas de admisibilidad legal por jurisdiccion

## 5) Hoja de ruta tecnica
1. Auth + RBAC + auditoria
2. PostgreSQL + PostGIS
3. Cola de trabajos (Celery/RQ)
4. Conectores por modulo
5. Motor de reglas de riesgo
6. Instalador `.exe` y actualizaciones firmadas
