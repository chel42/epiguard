"""Registre des pathogènes — chargement depuis JSON (config/pathogens/)."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Optional

_PATHOGENS_DIR = Path(__file__).resolve().parent / "pathogens"


def list_pathogen_files() -> list[Path]:
    if not _PATHOGENS_DIR.exists():
        return []
    return sorted(_PATHOGENS_DIR.glob("*.json"))


def load_pathogen_from_file(path: Path) -> dict:
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def load_all_pathogens() -> list[dict]:
    return [load_pathogen_from_file(p) for p in list_pathogen_files()]


def get_pathogen_by_name(maladie: str) -> Optional[dict]:
    key = maladie.strip().lower()
    for proto in load_all_pathogens():
        if proto.get("maladie", "").strip().lower() == key:
            return proto
    return None


def list_pathogen_names() -> list[str]:
    return [p.get("maladie", "") for p in load_all_pathogens() if p.get("maladie")]
