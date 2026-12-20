# Gerviz Autonomous AI Engineering & Self-Improvement Engine

> **40 specialized engineering agents that together act as Gerviz's development,
> research, innovation, QA and continuous-improvement department — not 40
> chatbots.**

This package contains the **engine parts** of the Gerviz master plan, built to
be dropped into an existing Gerviz deployment (stdlib-only core, incremental
integration — no platform rewrite):

| # | Part | Module | Master-prompt section |
|---|------|--------|----------------------|
| 1 | 40 specialized agents (specs, prompts, tools, permissions, metrics) | `gerviz/agents/` | §2 |
| 2 | 10-stage autonomous task execution pipeline | `gerviz/orchestration/executor.py` | §3 |
| 3 | Intelligent capability detection & task routing | `gerviz/orchestration/{capabilities,router,planner}.py` | §3 |
| 4 | Dynamic Service Registry + New Capability Development Workflow | `gerviz/services/` | §5 |
| 5 | Self-improving answer engine (9 quality dimensions) | `gerviz/quality/evaluator.py` | §6 |
| 6 | Continuous agent improvement (failure mining → proposals → eval → gate → deploy) | `gerviz/self_improvement/` | §7, §12 |
| 7 | Multi-model router with fallback, privacy & cost tracking | `gerviz/models/` | §8 |
| 8 | Shared knowledge & memory with tenant isolation | `gerviz/knowledge/` | §9 |
| 9 | Tool registry with permission ladder + honest `capability_missing` gaps | `gerviz/tools/` | §4, §10 |
| 10 | Approval gates + append-only audit trail for sensitive operations | `gerviz/security/` | §10, §12 |
| 11 | Administrator dashboard (agents, tasks, services, quality, cost, approvals) | `gerviz/dashboard/` | §11 |
| 12 | Metrics & cost accounting | `gerviz/metrics/` | §11 |

## Quick start

```bash
pip install -r requirements.txt      # fastapi, uvicorn, pytest (dashboard + tests)

# run one customer job through the full 10-stage workflow
python -m gerviz.main "Build me a complete website with an integrated payment system"

# start the administrator dashboard on http://localhost:8000
python -m gerviz.main --serve

# run one OBSERVE→…→IMPROVE cycle
python -m gerviz.main --cycle

# test everything
python -m pytest -q
```

## What actually runs (no simulated completion)

* **Real verification** — `run_tests` executes the workspace pytest suite and
  the delivered result carries the evidence; a claim without evidence never
  passes the verification stage.
* **Real gaps** — tools that are declared but not wired in this deployment
  return `capability_missing`; the pipeline opens the *New Capability
  Development Workflow* instead of answering “unavailable”. The workflow
  **scaffolds a real module + a real pytest test**, runs it, and only then
  moves the service toward `available`.
* **Real safety** — payments, auth, destructive DB, security, infra-spend and
  high-risk deploys are blocked behind the owner approval gate with an
  append-only audit log (§10 of the master prompt).
* **Real quality gating** — answers are scored on the nine dimensions
  (accuracy, relevance, completeness, logical_consistency,
  technical_correctness, clarity, language_quality, instruction_compliance,
  hallucination_risk); below the threshold the correction loop reworks the
  answer (max N attempts) and, if still below, the delivery is explicitly
  marked `completed_with_warnings`.
* **Real improvement loop** — proposals are validated on an evaluation
  dataset with measurable scores and deploy only after owner approval.

## The 40 agents

```
A. Management & Orchestration (5)   agent-01 Chief AI Architect … agent-05 Intelligent Task Routing
B. Software Engineering (10)        agent-06 Frontend … agent-15 Automation Development
C. Code Intelligence (8)            agent-16 Codebase Understanding … agent-23 Dependency Management
D. AI & Knowledge Engineering (6)   agent-24 AI Model Integration … agent-29 Context and Memory
E. Service & Capability Dev (5)     agent-30 New Service Discovery … agent-34 Customer Req. Innovation
F. Security & Quality (6)           agent-35 Software Testing … agent-40 Continuous Self-Improvement
```

Every agent is an `AgentSpec` in `gerviz/agents/catalog.py` with: mission,
responsibilities, capability tags, granted tools, permission boundary, model
tier and performance metrics — plus a generated specialized system prompt
(`Agent.system_prompt()`).

## Integrating into an existing Gerviz deployment (§13)

The core is dependency-free (Python stdlib). Adopt parts incrementally:

```python
from gerviz.engine import GervizEngine

engine = GervizEngine()                    # or wire your own stores
result = engine.handle_request("…", customer_id="acme")
engine.run_improvement_cycle()
engine.approve_pending()                   # owner: release gated changes
```

* Reuse your existing model providers by subclassing
  `gerviz.models.providers.BaseProvider` and registering them in `ModelRouter`.
* Reuse your existing database/tools by registering `ToolDef` handlers in
  `ToolRegistry` — anything not registered yet is reported honestly as
  `capability_missing` and can be developed through the capability workflow.
* The FastAPI app (`gerviz/dashboard/api.py`) is a thin read/write layer; mount
  its routes into your existing API gateway if Gerviz already has one.

## Configuration

Environment / `EngineConfig` fields: `GERVIZ_DATA_DIR`, `data_dir`,
`workspace_dir`, `min_delivery_quality` (0.65), `max_correction_attempts` (2),
`max_plan_steps` (12), `enable_remote_models` (False — set True and provide
`OPENAI_API_KEY` / `ANTHROPIC_API_KEY` to leave the offline mock provider),
`owner_approved`.

Credentials are read from the environment only and never persisted.

## Layout

```
gerviz/
├── engine.py               # facade wiring all parts
├── config.py
├── agents/                 # base.py, catalog.py (40 agents), registry.py
├── orchestration/          # capabilities.py, router.py, planner.py, executor.py
├── models/                 # providers.py (mock/openai/anthropic), router.py
├── quality/                # evaluator.py — 9-dimension scoring
├── services/               # registry.py, capability_workflow.py
├── self_improvement/       # analyzer.py, loop.py
├── knowledge/              # store.py — tenant-isolated memory
├── tools/                  # builtin.py — permissioned tool registry
├── security/               # permissions.py, approvals.py
├── metrics/                # store.py
└── dashboard/              # api.py + static/index.html
tests/                      # 60+ tests covering every section above
docs/ARCHITECTURE.md        # data flow, stage diagram, safety model
```

## License / status

Prototype engine (v0.1.0) implementing sections 1–13 of the Gerviz master
prompt as independently testable parts. Production hardening (encrypted
credential storage, real provider billing, Git-backed prompt deployment) is
scaffolded at clearly marked integration points.
