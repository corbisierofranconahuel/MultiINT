# Creditos: Franco Nahuel Corbisiero
from pathlib import Path

from PyInstaller.utils.hooks import collect_submodules


project_root = Path.cwd()
datas = [
    (str(project_root / "frontend"), "frontend"),
    (str(project_root / "imagen"), "imagen"),
]
hiddenimports = []
hiddenimports += collect_submodules("uvicorn")
hiddenimports += collect_submodules("fastapi")
hiddenimports += collect_submodules("starlette")
hiddenimports += collect_submodules("anyio")

a = Analysis(
    ["launcher.py"],
    pathex=[str(project_root / "backend"), str(project_root)],
    binaries=[],
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
    optimize=0,
)
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="MultiINT",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    console=False,
    icon=str(project_root / "imagen" / "multiint.ico"),
)

coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=True,
    upx_exclude=[],
    name="MultiINT",
)
