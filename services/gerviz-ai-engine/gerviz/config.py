"""Central configuration for the Gerviz engine."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path


def _default_data_dir() -> Path:
    env = os.environ.get("GERVIZ_DATA_DIR")
    if env:
        return Path(env)
    return Path.home() / ".gerviz" / "data"


@dataclass
class EngineConfig:
    """Runtime configuration (all overridable through environment)."""

    data_dir: Path = field(default_factory=_default_data_dir)
    workspace_dir: Path = field(default_factory=lambda: Path.cwd() / "gerviz_workspace")

    # Orchestration
    max_correction_attempts: int = 2
    max_plan_steps: int = 12

    # Quality gate: answers below this score are reworked before delivery
    min_delivery_quality: float = 0.65

    # Model router
    default_model_tier: str = "standard"
    enable_remote_models: bool = False  # only enabled when API keys are present

    # Safety: autonomous production changes stay behind approval gates
    owner_approved: bool = False

    def ensure_dirs(self) -> None:
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.workspace_dir.mkdir(parents=True, exist_ok=True)


CONFIG = EngineConfig()
