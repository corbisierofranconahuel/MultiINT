# Creditos: Franco Nahuel Corbisiero
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from app.paths import image_dir, index_html, static_dir
from app.routers.health import router as health_router
from app.routers.intel import router as intel_router

app = FastAPI(title="INTEL Platform", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router, prefix="/api")
app.include_router(intel_router, prefix="/api")

app.mount("/static", StaticFiles(directory=str(static_dir())), name="static")
app.mount("/imagen", StaticFiles(directory=str(image_dir())), name="imagen")


@app.get("/")
def root() -> FileResponse:
    return FileResponse(str(index_html()))
