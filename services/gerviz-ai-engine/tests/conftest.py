"""Shared fixtures: every test runs against an isolated temp workspace."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

# make the package importable when running pytest from the project root
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from gerviz.config import EngineConfig  # noqa: E402
from gerviz.engine import GervizEngine  # noqa: E402


@pytest.fixture()
def engine(tmp_path: Path) -> GervizEngine:
    cfg = EngineConfig(
        data_dir=tmp_path / "data",
        workspace_dir=tmp_path / "workspace",
        owner_approved=False,
    )
    return GervizEngine(config=cfg)


@pytest.fixture()
def approved_engine(tmp_path: Path) -> GervizEngine:
    cfg = EngineConfig(
        data_dir=tmp_path / "data",
        workspace_dir=tmp_path / "workspace",
        owner_approved=True,
    )
    return GervizEngine(config=cfg)
