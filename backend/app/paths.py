from __future__ import annotations

import os
import sys
from pathlib import Path


def bundle_root() -> Path:
    if getattr(sys, "frozen", False):
        meipass = getattr(sys, "_MEIPASS", None)
        if meipass:
            return Path(meipass)
        return Path(sys.executable).resolve().parent
    return Path(__file__).resolve().parents[2]


def project_root() -> Path:
    return Path(__file__).resolve().parents[2]


def user_data_root() -> Path:
    local_appdata = os.getenv("LOCALAPPDATA")
    if local_appdata:
        return Path(local_appdata) / "MultiINT"
    return Path.home() / ".multiint"


def runtime_root() -> Path:
    return user_data_root() if getattr(sys, "frozen", False) else project_root()


def frontend_dir() -> Path:
    return bundle_root() / "frontend"


def static_dir() -> Path:
    return frontend_dir() / "static"


def image_dir() -> Path:
    return bundle_root() / "imagen"


def index_html() -> Path:
    return frontend_dir() / "index.html"


def config_dir() -> Path:
    return runtime_root() / "config"


def config_path() -> Path:
    return config_dir() / "local_settings.json"
