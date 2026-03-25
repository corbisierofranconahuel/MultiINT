from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool

from app.schemas import AppSettings, IntelRequest, IntelResponse
from app.settings_store import get_settings, save_settings
from app.services import analyze_imint_upload, check_social_profiles, compare_imint_uploads, get_source_catalog, get_threat_widgets, process_intel_request

router = APIRouter(tags=["intel"])

ALLOWED_MODULES = {
    "imint",
    "geoint",
    "cybint",
    "socmint",
    "threat_monitoring",
}


@router.post("/intel/process", response_model=IntelResponse)
async def process_intel(payload: IntelRequest) -> IntelResponse:
    module = payload.module.lower().strip()

    if module not in ALLOWED_MODULES:
        raise HTTPException(status_code=400, detail="Module not supported")

    return await run_in_threadpool(process_intel_request, payload)


@router.get("/intel/sources")
def intel_sources(module: str | None = None) -> dict:
    if module:
        normalized = module.lower().strip()
        if normalized not in ALLOWED_MODULES:
            raise HTTPException(status_code=400, detail="Module not supported")
        return {"module": normalized, "sources": get_source_catalog(normalized)}

    return {"sources_by_module": get_source_catalog()}


@router.post("/intel/imint/upload")
async def imint_upload(file: UploadFile = File(...)) -> dict:
    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename required")

    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Only image files are supported")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Empty file")
    if len(content) > 15 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image too large (max 15 MB)")

    return await run_in_threadpool(analyze_imint_upload, content, file.filename)


@router.post("/intel/imint/compare")
async def imint_compare(primary: UploadFile = File(...), secondary: UploadFile = File(...)) -> dict:
    if not primary.filename or not secondary.filename:
        raise HTTPException(status_code=400, detail="Two filenames are required")
    for upload in (primary, secondary):
        if not upload.content_type or not upload.content_type.startswith("image/"):
            raise HTTPException(status_code=400, detail="Only image files are supported")
    primary_content = await primary.read()
    secondary_content = await secondary.read()
    if not primary_content or not secondary_content:
        raise HTTPException(status_code=400, detail="Both images must have content")
    if len(primary_content) > 15 * 1024 * 1024 or len(secondary_content) > 15 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image too large (max 15 MB each)")
    return await run_in_threadpool(compare_imint_uploads, primary_content, primary.filename, secondary_content, secondary.filename)


@router.get("/intel/socmint/profile-check")
async def socmint_profile_check(username: str) -> dict:
    user = username.strip()
    if not user:
        raise HTTPException(status_code=400, detail="username required")
    return await run_in_threadpool(check_social_profiles, user)


@router.get("/intel/threat-widgets")
async def threat_widgets() -> dict:
    return await run_in_threadpool(get_threat_widgets)


@router.get("/settings", response_model=AppSettings)
def read_settings() -> AppSettings:
    return get_settings()


@router.post("/settings", response_model=AppSettings)
def write_settings(payload: AppSettings) -> AppSettings:
    return save_settings(payload)
