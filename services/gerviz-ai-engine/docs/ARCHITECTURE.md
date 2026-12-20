# Gerviz Engine — Architecture

## 1. Data flow of one customer request (§3)

```
customer request
      │
      ▼
┌──────────── TaskExecutor (10 stages) ────────────────────────────┐
│ 1 receive        raw request captured + traced                   │
│ 2 understand     agent-04 → objective / constraints / criteria  │
│ 3 capabilities   detect_capabilities() → capability tags        │
│ 4 select agents  IntelligentRouter → ranked specialists          │
│ 5 tools          union of granted tools (missing → gap log)      │
│ 6 decompose      TaskPlanner → ordered steps w/ verify predicates│
│ 7 execute        per step: tool dispatch + model invocation      │
│                   ├─ capability_missing + critical gap           │
│                   │    └─▶ New Capability Development Workflow   │
│                   └─ denied → permission failure (no fake OK)    │
│ 8 verify         all steps done + REAL test run + 9-dim quality  │
│ 9 correct        rework loop (max N): fix failed steps,          │
│                  regenerate answer with explicit corrections     │
│ 10 deliver       evidence-attached answer → knowledge store      │
└──────────────────────────────────────────────────────────────────┘
      │
      ▼
TaskContext { trace, plan, quality report, capability reports, artifacts }
      │
      ├──▶ MetricsStore (tasks, quality scores, model cost/tokens)
      ├──▶ KnowledgeStore (customer-namespaced outcome)
      └──▶ Dashboard /api/tasks, /api/quality, /api/services
```

## 2. Agent model (§2, §7)

```
AgentSpec ──▶ Agent ──▶ system_prompt()   (specialized, template + spec)
   │            ├────▶ task_history → success_rate / avg quality
   │            └────▶ status active|inactive (dashboard toggle)
   ├─ capabilities[]  → routing keys
   ├─ tools[]         → filtered by ToolRegistry permission ladder
   ├─ permissions[]   → read < write < execute < deploy < admin
   └─ model_tier      → ModelRouter profile (fast/standard/coding/reasoning)
```

## 3. Missing-capability path (§5)

```
request → detect gap (missing_capabilities / looks_like_new_service)
       → CapabilityWorkflow
            proposed → developing  (scaffold real module + real pytest file)
                     → testing     (subprocess pytest for real)
                     → validated   (security + perf checklist recorded)
                     → pending_approval (ApprovalGate: high_risk_deploy)
                     → available   (only after owner approval) → discover()
```

Never: “service unavailable”. Never: “done” without a green test.

## 4. Quality engine (§6)

Nine dimensions, weighted:

| dimension | weight | signal |
|---|---|---|
| accuracy | 1.4 | verification evidence, citations, `verified` flag |
| hallucination_risk (safety) | 1.4 | hedges, unsupported numbers |
| technical_correctness | 1.3 | balanced fences, no placeholders/absolutes |
| relevance | 1.2 | stop-word-filtered overlap with the question |
| instruction_compliance | 1.2 | explicit instructions satisfied |
| completeness | 1.0 | length, structure, question parts covered |
| logical_consistency | 1.0 | duplication ratio, discourse markers |
| clarity | 0.8 | sentence length, long-word ratio, headings |
| language_quality | 0.7 | repetition, filler words |

Delivery threshold `min_delivery_quality = 0.65`; below it the executor
reworks up to `max_correction_attempts`, then delivers with explicit warnings
or fails — never silently.

An optional `llm_judge` can be injected (`ResponseQualityEvaluator(llm_judge=…)`
) and combines 50/50 with the rule-based scores (`method="hybrid_llm"`).

## 5. Self-improvement loop (§7, §12)

```
OBSERVE   MetricsStore summary + agent histories
ANALYZE   FailureAnalyzer: error signatures (permission_denied,
          missing_capability, timeout, quality_below_threshold, …)
IDENTIFY  gaps = recurring errors ∪ weak agents ∪ quality regressions
PLAN      Proposal{kind: prompt|workflow|tool|routing|agent, measurable rationale}
DEVELOP   candidate configuration
TEST      evaluation dataset (EVAL_DATASET) → score_before vs score_after
VALIDATE  score_after ≥ score_before AND ≥ 0.6  else rejected
APPROVE   ApprovalGate(category="security_change") ← owner only
DEPLOY   recorded to the improvement log (Git+CI hook point)
MONITOR   metrics recorded → next cycle observes the effect
```

## 6. Safety model (§10, §12)

* Permission ladder enforced on every tool dispatch.
* Sensitive categories always gated: `destructive_db`, `auth_change`,
  `payment_change`, `security_change`, `infra_spend`, `high_risk_deploy`.
* Gate semantics: blocked request creates an approval record; execution only
  happens when an **approved** record for the same description exists.
* Append-only audit log (`audit.jsonl`) records requested/approved/rejected/
  executed events.
* Tenant isolation: `KnowledgeStore` namespaces (`global`, `agent:*`,
  `customer:*`) — cross-customer reads return `None`/empty as if absent.

## 7. Multi-model routing (§8)

`TaskProfile{tier, complexity, needs_coding, needs_reasoning, speed_matters,
privacy_restricted, approx_tokens}` → scored candidates → ordered fallback
list. Provider failures mark the model `down` and fall through to the next
candidate; every call records tokens + cost in `MetricsStore`.
`allow_remote=False` (default) keeps everything on the offline `MockProvider`
so tests and demos are deterministic; set `OPENAI_API_KEY`/`ANTHROPIC_API_KEY`
and `enable_remote_models=True` for live providers.

## 8. Extension points for an existing Gerviz repo (§13)

1. `ToolRegistry.register(ToolDef(...))` — wire your internal APIs as tools.
2. `ModelRouter(providers=[...])` — add your model vendors.
3. `KnowledgeStore(path)` — point at your storage; keep namespaces as-is for
   tenant isolation.
4. `gerviz/dashboard/api.py` routes — mount into your existing web server.
5. `ImprovementLoop._deploy()` — replace with your Git branch + CI trigger.
