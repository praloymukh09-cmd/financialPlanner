"""App settings: where the Excel file lives, stored in a small JSON file."""
from __future__ import annotations

import json
import os
from pathlib import Path


def _settings_dir() -> Path:
    base = os.environ.get("APPDATA")
    if base:
        return Path(base) / "BudgetPlanner"
    return Path.home() / ".budgetplanner"


SETTINGS_FILE = _settings_dir() / "settings.json"


def default_data_path() -> Path:
    """OneDrive\\BudgetPlanner\\budget.xlsx when OneDrive exists, else Documents."""
    for var in ("OneDrive", "OneDriveConsumer", "OneDriveCommercial"):
        root = os.environ.get(var)
        if root and Path(root).exists():
            return Path(root) / "BudgetPlanner" / "budget.xlsx"
    onedrive = Path.home() / "OneDrive"
    if onedrive.exists():
        return onedrive / "BudgetPlanner" / "budget.xlsx"
    return Path.home() / "Documents" / "BudgetPlanner" / "budget.xlsx"


def load_settings() -> dict:
    settings = {"data_path": str(default_data_path())}
    if os.environ.get("BUDGET_FILE"):
        settings["data_path"] = os.environ["BUDGET_FILE"]
        return settings
    try:
        settings.update(json.loads(SETTINGS_FILE.read_text(encoding="utf-8")))
    except (OSError, ValueError):
        pass
    return settings


def save_settings(settings: dict) -> None:
    SETTINGS_FILE.parent.mkdir(parents=True, exist_ok=True)
    SETTINGS_FILE.write_text(json.dumps(settings, indent=2), encoding="utf-8")
