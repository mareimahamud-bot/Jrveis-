import importlib.util
import os
import sys

# Load this service's app/main.py under a unique module name. All four
# services have an `app.main` module, so a plain `from app.main import app`
# collides when pytest collects the suites in one process (the first
# imported `app.main` wins for every service). Loading by file path under a
# unique name keeps each suite testing its own service.
_SERVICE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_spec = importlib.util.spec_from_file_location(
    "jarvis_research_main", os.path.join(_SERVICE_DIR, "app", "main.py")
)
_mod = importlib.util.module_from_spec(_spec)
sys.modules["jarvis_research_main"] = _mod
_spec.loader.exec_module(_mod)
