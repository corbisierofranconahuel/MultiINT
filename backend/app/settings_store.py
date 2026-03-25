from __future__ import annotations

import json

from app.schemas import AppSettings
from app.paths import config_path


SETTINGS_PATH = config_path()


def get_settings() -> AppSettings:
    if not SETTINGS_PATH.exists():
        return AppSettings()
    try:
        data = json.loads(SETTINGS_PATH.read_text(encoding="utf-8"))
    except Exception:
        return AppSettings()
    return AppSettings(**data)


def save_settings(payload: AppSettings) -> AppSettings:
    SETTINGS_PATH.parent.mkdir(parents=True, exist_ok=True)
    SETTINGS_PATH.write_text(payload.model_dump_json(indent=2), encoding="utf-8")
    return payload
