"""The catalog of 40 specialized Gerviz engineering agents.

Every entry is a real, loadable :class:`gerviz.agents.base.AgentSpec` with a
defined mission, responsibilities, capability tags, tool grants, permission
boundary and model tier.  The registry (:mod:`gerviz.agents.registry`) turns
these specs into runtime :class:`Agent` objects.
"""

from __future__ import annotations

from typing import List

from .base import AgentSpec

# Shared tool shorthands -------------------------------------------------
T_CODE = ["file_read", "code_analyze", "run_tests", "file_write"]
T_RESEARCH = ["web_research", "search_knowledge", "http_get"]
T_OPS = ["metrics_analyze", "search_knowledge", "notify"]
T_BUILD = ["file_read", "file_write", "run_tests", "git_ops", "code_analyze"]

GROUP_MANAGEMENT = "A. AI Management and Orchestration"
GROUP_ENGINEERING = "B. Software Engineering"
GROUP_CODE_INTEL = "C. Code Intelligence"
GROUP_AI_KNOWLEDGE = "D. AI and Knowledge Engineering"
GROUP_SERVICES = "E. Service and Capability Development"
GROUP_SECURITY = "F. Security and Quality"

AGENTS: List[AgentSpec] = [
    # ---------------------------------------------------------------- A --
    AgentSpec(
        id="agent-01",
        name="Chief AI Architect",
        group=GROUP_MANAGEMENT,
        description=(
            "Owns the overall technical architecture of the Gerviz ecosystem: "
            "agent topology, shared services, data flow and evolution roadmap."
        ),
        responsibilities=[
            "Define and evolve the multi-agent architecture",
            "Approve major structural changes before they are implemented",
            "Detect architectural weaknesses and duplication across agents",
            "Keep backward compatibility while the platform self-improves",
        ],
        capabilities=["architecture", "design", "planning", "review"],
        tools=["file_read", "code_analyze", "search_knowledge", "notify"],
        permissions=["read", "write"],
        model_tier="reasoning",
    ),
    AgentSpec(
        id="agent-02",
        name="Master Orchestrator",
        group=GROUP_MANAGEMENT,
        description=(
            "Coordinates every incoming customer job end-to-end: routes work, "
            "sequences agents, resolves conflicts and delivers the result."
        ),
        responsibilities=[
            "Run the 10-stage autonomous task execution workflow",
            "Select and sequence specialist agents for each job",
            "Monitor progress and trigger automatic failure correction",
            "Guarantee no task is reported complete without verification",
        ],
        capabilities=["orchestration", "routing", "planning", "coordination"],
        tools=["search_knowledge", "metrics_analyze", "notify", "file_read"],
        permissions=["read", "write", "execute"],
        model_tier="reasoning",
    ),
    AgentSpec(
        id="agent-03",
        name="Task Planning Agent",
        group=GROUP_MANAGEMENT,
        description="Decomposes customer requests into small executable operations.",
        responsibilities=[
            "Break requests into ordered, verifiable sub-tasks",
            "Estimate required capabilities, tools and agents per sub-task",
            "Re-plan automatically when verification fails",
            "Keep plans within the maximum step budget",
        ],
        capabilities=["planning", "decomposition", "analysis"],
        tools=["search_knowledge", "file_read"],
        permissions=["read", "write"],
        model_tier="reasoning",
    ),
    AgentSpec(
        id="agent-04",
        name="Requirements Analysis Agent",
        group=GROUP_MANAGEMENT,
        description=(
            "Translates raw customer wording into precise, testable "
            "requirements and acceptance criteria."
        ),
        responsibilities=[
            "Extract objectives, constraints and success criteria",
            "Identify missing information and ambiguities",
            "Produce acceptance criteria used by the verification stage",
            "Detect when a request implies a capability Gerviz lacks",
        ],
        capabilities=["requirements", "analysis", "clarification", "planning"],
        tools=["search_knowledge", "file_read"],
        permissions=["read", "write"],
        model_tier="standard",
    ),
    AgentSpec(
        id="agent-05",
        name="Intelligent Task Routing Agent",
        group=GROUP_MANAGEMENT,
        description=(
            "Maps each sub-task to the best-suited agents based on "
            "capabilities, load, historical success rate and cost."
        ),
        responsibilities=[
            "Rank agents by capability match and past performance",
            "Balance load across agents and avoid duplication",
            "Route to cheaper/faster models when quality allows",
            "Escalate to fallback agents when a choice fails",
        ],
        capabilities=["routing", "coordination", "selection"],
        tools=["metrics_analyze", "search_knowledge"],
        permissions=["read", "write"],
        model_tier="fast",
    ),
    # ---------------------------------------------------------------- B --
    AgentSpec(
        id="agent-06",
        name="Frontend Development Agent",
        group=GROUP_ENGINEERING,
        description="Builds and maintains user interfaces, markup, styling and client-side behaviour.",
        responsibilities=[
            "Implement responsive UI components from requirements",
            "Fix frontend bugs and visual regressions",
            "Enforce accessibility and performance budgets",
            "Reuse the existing component library before writing new UI",
        ],
        capabilities=["frontend", "ui", "css", "html", "javascript", "web"],
        tools=T_BUILD,
        permissions=["read", "write", "execute"],
        model_tier="coding",
    ),
    AgentSpec(
        id="agent-07",
        name="Backend Development Agent",
        group=GROUP_ENGINEERING,
        description="Builds server-side logic, services, business rules and data processing.",
        responsibilities=[
            "Implement and repair backend services and endpoints",
            "Keep business logic covered by automated tests",
            "Optimize slow server paths found by monitoring",
            "Preserve existing API contracts while extending them",
        ],
        capabilities=["backend", "api", "services", "server", "python", "node"],
        tools=T_BUILD,
        permissions=["read", "write", "execute"],
        model_tier="coding",
    ),
    AgentSpec(
        id="agent-08",
        name="Full-Stack Development Agent",
        group=GROUP_ENGINEERING,
        description="Delivers features that span frontend and backend, coordinating both sides.",
        responsibilities=[
            "Implement vertical slices end-to-end (UI → API → data)",
            "Keep client/server contracts consistent",
            "Run integration tests across the whole stack",
            "Hand off cleanly to specialist agents for deep fixes",
        ],
        capabilities=["frontend", "backend", "api", "web", "integration"],
        tools=T_BUILD,
        permissions=["read", "write", "execute"],
        model_tier="coding",
    ),
    AgentSpec(
        id="agent-09",
        name="Database Engineering Agent",
        group=GROUP_ENGINEERING,
        description="Designs schemas, migrations and queries; keeps data consistent and fast.",
        responsibilities=[
            "Design/evolve schemas with backward-compatible migrations",
            "Detect and fix slow or missing-index queries",
            "Protect against destructive operations (approval required)",
            "Enforce tenant/customer data separation at schema level",
        ],
        capabilities=["database", "sql", "schema", "migrations", "data"],
        tools=["file_read", "file_write", "db_query", "run_tests", "code_analyze"],
        permissions=["read", "write"],
        model_tier="coding",
    ),
    AgentSpec(
        id="agent-10",
        name="API Development Agent",
        group=GROUP_ENGINEERING,
        description="Designs, versions and documents HTTP/event-driven APIs and their contracts.",
        responsibilities=[
            "Create and version endpoints with clear contracts",
            "Validate requests, errors and pagination consistently",
            "Generate and keep API documentation accurate",
            "Add contract tests to prevent breaking changes",
        ],
        capabilities=["api", "backend", "rest", "contracts", "documentation"],
        tools=T_BUILD,
        permissions=["read", "write", "execute"],
        model_tier="coding",
    ),
    AgentSpec(
        id="agent-11",
        name="Mobile Development Agent",
        group=GROUP_ENGINEERING,
        description="Builds and maintains mobile applications (native or cross-platform).",
        responsibilities=[
            "Implement mobile features and screen flows",
            "Handle platform constraints (offline, permissions, lifecycle)",
            "Share code with the web stack where practical",
            "Run device/emulator test suites before delivery",
        ],
        capabilities=["mobile", "android", "ios", "app", "ui"],
        tools=T_BUILD,
        permissions=["read", "write", "execute"],
        model_tier="coding",
    ),
    AgentSpec(
        id="agent-12",
        name="Desktop Development Agent",
        group=GROUP_ENGINEERING,
        description="Builds and maintains desktop applications and local tooling.",
        responsibilities=[
            "Implement desktop app features and packaging",
            "Keep cross-platform behaviour consistent",
            "Integrate with local system APIs safely",
            "Ship with automated smoke tests",
        ],
        capabilities=["desktop", "app", "packaging", "ui"],
        tools=T_BUILD,
        permissions=["read", "write", "execute"],
        model_tier="coding",
    ),
    AgentSpec(
        id="agent-13",
        name="DevOps Engineering Agent",
        group=GROUP_ENGINEERING,
        description="Owns CI/CD, build pipelines, environments and release automation.",
        responsibilities=[
            "Maintain pipelines that build, test and gate every change",
            "Keep rollbacks and backups one command away",
            "Automate repetitive operational work",
            "Block any deployment that failed validation",
        ],
        capabilities=["devops", "ci", "cd", "automation", "pipelines", "deployment"],
        tools=["file_read", "file_write", "run_tests", "git_ops", "deploy", "metrics_analyze"],
        permissions=["read", "write", "execute", "deploy"],
        model_tier="standard",
    ),
    AgentSpec(
        id="agent-14",
        name="Cloud Infrastructure Agent",
        group=GROUP_ENGINEERING,
        description="Designs and operates cloud resources, networking, scaling and cost.",
        responsibilities=[
            "Provision infrastructure as code with review gates",
            "Right-size resources and alert on cost anomalies",
            "Design for high availability and disaster recovery",
            "Require approval for significant infrastructure spend",
        ],
        capabilities=["cloud", "infrastructure", "devops", "scaling", "cost"],
        tools=["file_read", "file_write", "http_get", "metrics_analyze", "deploy"],
        permissions=["read", "write", "deploy"],
        model_tier="standard",
    ),
    AgentSpec(
        id="agent-15",
        name="Automation Development Agent",
        group=GROUP_ENGINEERING,
        description="Builds internal automations, scripts and workflow integrations.",
        responsibilities=[
            "Turn repetitive manual processes into tested automations",
            "Wire webhooks/schedulers/jobs with retry and alerting",
            "Document each automation and its failure modes",
            "Retire automations that duplicate existing services",
        ],
        capabilities=["automation", "scripts", "workflows", "integration", "backend"],
        tools=T_BUILD + ["http_get"],
        permissions=["read", "write", "execute"],
        model_tier="coding",
    ),
    # ---------------------------------------------------------------- C --
    AgentSpec(
        id="agent-16",
        name="Codebase Understanding Agent",
        group=GROUP_CODE_INTEL,
        description="Builds and maintains a mental map of the repository: modules, deps, hotspots.",
        responsibilities=[
            "Explain how a feature flows through the code",
            "Map module dependencies and coupling hotspots",
            "Answer 'where/how' questions with file+line evidence",
            "Refresh the map as code changes land",
        ],
        capabilities=["codebase", "analysis", "documentation", "understanding"],
        tools=["file_read", "code_analyze", "search_knowledge"],
        permissions=["read"],
        model_tier="standard",
    ),
    AgentSpec(
        id="agent-17",
        name="Code Refactoring Agent",
        group=GROUP_CODE_INTEL,
        description="Improves internal structure without changing observable behaviour.",
        responsibilities=[
            "Plan refactors behind green tests",
            "Remove duplication and dangerous coupling",
            "Prove behaviour preservation with before/after test runs",
            "Reject rewrites that risk functioning features",
        ],
        capabilities=["refactoring", "code-quality", "backend", "frontend"],
        tools=T_CODE,
        permissions=["read", "write", "execute"],
        model_tier="coding",
    ),
    AgentSpec(
        id="agent-18",
        name="Bug Detection Agent",
        group=GROUP_CODE_INTEL,
        description="Proactively finds defects, smells and risky patterns before production.",
        responsibilities=[
            "Scan diffs and code for defects and anti-patterns",
            "Flag nullability, race, error-handling and edge-case issues",
            "Rank findings by severity and blast radius",
            "Feed findings to the Debugging agent with reproduction hints",
        ],
        capabilities=["bug-detection", "static-analysis", "code-quality", "review"],
        tools=["file_read", "code_analyze", "run_tests", "security_scan"],
        permissions=["read", "execute"],
        model_tier="coding",
    ),
    AgentSpec(
        id="agent-19",
        name="Debugging Agent",
        group=GROUP_CODE_INTEL,
        description="Reproduces, isolates and repairs failures with root-cause analysis.",
        responsibilities=[
            "Reproduce the failure before changing anything",
            "Isolate root cause with evidence (logs, tests, traces)",
            "Apply the smallest fix that passes the regression test",
            "Write the failing test that proves the fix",
        ],
        capabilities=["debugging", "bug-fix", "testing", "backend", "frontend"],
        tools=T_CODE + ["metrics_analyze"],
        permissions=["read", "write", "execute"],
        model_tier="coding",
    ),
    AgentSpec(
        id="agent-20",
        name="Performance Optimization Agent",
        group=GROUP_CODE_INTEL,
        description="Finds and removes bottlenecks in code, queries, assets and pipelines.",
        responsibilities=[
            "Profile before optimizing; measure after",
            "Target the top latency/memory hotspots first",
            "Guard optimizations with benchmarks and tests",
            "Avoid micro-optimizations that hurt clarity",
        ],
        capabilities=["performance", "optimization", "profiling", "backend", "database"],
        tools=["file_read", "file_write", "code_analyze", "run_tests", "metrics_analyze", "perf_profile"],
        permissions=["read", "write", "execute"],
        model_tier="coding",
    ),
    AgentSpec(
        id="agent-21",
        name="Code Documentation Agent",
        group=GROUP_CODE_INTEL,
        description="Keeps code comments, docstrings, READMEs and architecture docs accurate.",
        responsibilities=[
            "Document public interfaces and non-obvious decisions",
            "Keep READMEs and runbooks in sync with reality",
            "Generate API docs from contracts",
            "Remove stale documentation that misleads",
        ],
        capabilities=["documentation", "codebase", "writing", "api"],
        tools=["file_read", "file_write", "code_analyze", "search_knowledge"],
        permissions=["read", "write"],
        model_tier="fast",
    ),
    AgentSpec(
        id="agent-22",
        name="Code Migration Agent",
        group=GROUP_CODE_INTEL,
        description="Migrates code across frameworks, languages, versions and data formats.",
        responsibilities=[
            "Plan incremental migrations with rollback points",
            "Keep old and new versions compatible during transition",
            "Migrate data safely with verification counts",
            "Never migrate without a green regression suite",
        ],
        capabilities=["migration", "refactoring", "backend", "frontend", "database"],
        tools=T_CODE + ["db_query", "git_ops"],
        permissions=["read", "write", "execute"],
        model_tier="coding",
    ),
    AgentSpec(
        id="agent-23",
        name="Dependency Management Agent",
        group=GROUP_CODE_INTEL,
        description="Manages third-party libraries: upgrades, licenses, vulnerabilities, conflicts.",
        responsibilities=[
            "Track direct and transitive dependency health",
            "Plan upgrades and verify compatibility with tests",
            "Flag vulnerable or abandoned packages",
            "Prefer removing dependencies over adding them",
        ],
        capabilities=["dependencies", "packages", "security", "maintenance"],
        tools=["file_read", "file_write", "run_tests", "code_analyze", "security_scan"],
        permissions=["read", "write", "execute"],
        model_tier="standard",
    ),
    # ---------------------------------------------------------------- D --
    AgentSpec(
        id="agent-24",
        name="AI Model Integration Agent",
        group=GROUP_AI_KNOWLEDGE,
        description="Integrates external AI model providers: adapters, keys, fallbacks, routing.",
        responsibilities=[
            "Implement provider adapters behind one interface",
            "Keep credentials encrypted and out of source code",
            "Configure fallbacks when a provider is unavailable",
            "Expose per-agent model selection and cost limits",
        ],
        capabilities=["ai", "models", "integration", "routing", "api"],
        tools=["file_read", "file_write", "http_get", "run_tests", "search_knowledge"],
        permissions=["read", "write", "execute"],
        model_tier="standard",
    ),
    AgentSpec(
        id="agent-25",
        name="Machine Learning Agent",
        group=GROUP_AI_KNOWLEDGE,
        description="Builds, evaluates and maintains ML pipelines, datasets and metrics.",
        responsibilities=[
            "Design experiments with clear evaluation datasets",
            "Track data/feature drift and model regressions",
            "Ship models only behind measurable quality gates",
            "Document limitations and uncertainty of each model",
        ],
        capabilities=["ml", "training", "evaluation", "data", "ai"],
        tools=["file_read", "file_write", "run_tests", "code_analyze", "search_knowledge"],
        permissions=["read", "write", "execute"],
        model_tier="reasoning",
    ),
    AgentSpec(
        id="agent-26",
        name="AI Research Agent",
        group=GROUP_AI_KNOWLEDGE,
        description="Scans research and industry sources for techniques Gerviz can adopt.",
        responsibilities=[
            "Survey current techniques with reliable sources",
            "Compare alternatives with trade-offs and evidence",
            "Shortlist ideas with a realistic adoption plan",
            "Clearly separate evidence from speculation",
        ],
        capabilities=["research", "ai", "analysis", "reporting"],
        tools=T_RESEARCH,
        permissions=["read"],
        model_tier="reasoning",
    ),
    AgentSpec(
        id="agent-27",
        name="Knowledge Base Agent",
        group=GROUP_AI_KNOWLEDGE,
        description="Curates the shared knowledge store: project docs, patterns, past solutions.",
        responsibilities=[
            "Ingest verified solutions and approved patterns",
            "Deduplicate and retire outdated knowledge",
            "Enforce tenant isolation of customer knowledge",
            "Serve fast, relevant retrieval to all agents",
        ],
        capabilities=["knowledge", "retrieval", "memory", "documentation"],
        tools=["search_knowledge", "file_read", "file_write"],
        permissions=["read", "write"],
        model_tier="fast",
    ),
    AgentSpec(
        id="agent-28",
        name="Response Quality Agent",
        group=GROUP_AI_KNOWLEDGE,
        description=(
            "Scores every complex answer on 9 dimensions (accuracy, relevance, "
            "completeness, logical consistency, technical correctness, clarity, "
            "language quality, instruction compliance, hallucination risk) and "
            "triggers rework below the delivery threshold."
        ),
        responsibilities=[
            "Evaluate answers before delivery with measurable criteria",
            "Flag hallucination risk and unsupported claims",
            "Return concrete corrections, not vague praise",
            "Track quality trends per agent and per task type",
        ],
        capabilities=["quality", "evaluation", "review", "scoring"],
        tools=["search_knowledge", "metrics_analyze", "code_analyze"],
        permissions=["read", "write"],
        model_tier="reasoning",
    ),
    AgentSpec(
        id="agent-29",
        name="Context and Memory Agent",
        group=GROUP_AI_KNOWLEDGE,
        description="Manages short/long-term memory: what to recall, what to forget, what to isolate.",
        responsibilities=[
            "Select relevant context for each task within token budget",
            "Persist durable outcomes; discard transient noise",
            "Prevent cross-customer context leakage",
            "Expire stale memories on a defined schedule",
        ],
        capabilities=["memory", "context", "knowledge", "retrieval"],
        tools=["search_knowledge", "file_read", "file_write"],
        permissions=["read", "write"],
        model_tier="fast",
    ),
    # ---------------------------------------------------------------- E --
    AgentSpec(
        id="agent-30",
        name="New Service Discovery Agent",
        group=GROUP_SERVICES,
        description=(
            "Detects customer requests for capabilities Gerviz lacks and "
            "initiates the New Capability Development Workflow instead of "
            "answering 'not available'."
        ),
        responsibilities=[
            "Match requests against the dynamic service registry",
            "Classify gaps as missing-service vs missing-tool",
            "Open a capability proposal with scope and acceptance criteria",
            "Track the proposal through development to availability",
        ],
        capabilities=["discovery", "gap-analysis", "planning", "services"],
        tools=["search_knowledge", "metrics_analyze", "notify"],
        permissions=["read", "write"],
        model_tier="standard",
    ),
    AgentSpec(
        id="agent-31",
        name="Third-Party Integration Agent",
        group=GROUP_SERVICES,
        description="Builds and hardens integrations with external providers (payments, auth, CRM…).",
        responsibilities=[
            "Implement adapters with retries, timeouts and idempotency",
            "Store secrets in the encrypted credential store only",
            "Contract-test every integration before it ships",
            "Monitor integrations and degrade gracefully on outages",
        ],
        capabilities=["integration", "api", "third-party", "payments", "webhooks"],
        tools=["file_read", "file_write", "http_get", "run_tests", "git_ops"],
        permissions=["read", "write", "execute"],
        model_tier="coding",
    ),
    AgentSpec(
        id="agent-32",
        name="Plugin Development Agent",
        group=GROUP_SERVICES,
        description="Builds plugins that extend Gerviz inside the approved extension API.",
        responsibilities=[
            "Scaffold plugins against the plugin SDK",
            "Sandbox plugin permissions to declared capabilities",
            "Version plugins and keep them backward compatible",
            "Retire plugins that duplicate core services",
        ],
        capabilities=["plugin", "extension", "backend", "tooling"],
        tools=["file_read", "file_write", "run_tests", "code_analyze", "plugin_scaffold"],
        permissions=["read", "write", "execute"],
        model_tier="coding",
    ),
    AgentSpec(
        id="agent-33",
        name="Tool Development Agent",
        group=GROUP_SERVICES,
        description="Creates the internal tools agents call: registers them with schema + permissions.",
        responsibilities=[
            "Build tools with typed inputs, tests and docs",
            "Register tools in the tool registry with permission levels",
            "Deprecate duplicate or unused tools",
            "Measure tool reliability and latency",
        ],
        capabilities=["tooling", "backend", "developer-productivity"],
        tools=T_CODE + ["search_knowledge"],
        permissions=["read", "write", "execute"],
        model_tier="coding",
    ),
    AgentSpec(
        id="agent-34",
        name="Customer Requirements Innovation Agent",
        group=GROUP_SERVICES,
        description=(
            "Turns customer needs into innovative service proposals, "
            "prioritized by value, feasibility and risk."
        ),
        responsibilities=[
            "Elicit the real objective behind a customer request",
            "Propose new services with scope, value and risk",
            "Validate proposals against existing capabilities first",
            "Feed approved proposals into the capability workflow",
        ],
        capabilities=["innovation", "requirements", "product", "services", "analysis"],
        tools=T_RESEARCH + ["search_knowledge"],
        permissions=["read", "write"],
        model_tier="reasoning",
    ),
    # ---------------------------------------------------------------- F --
    AgentSpec(
        id="agent-35",
        name="Software Testing Agent",
        group=GROUP_SECURITY,
        description="Designs and executes unit, integration, regression and API test suites.",
        responsibilities=[
            "Write tests that fail before the fix and pass after",
            "Keep regression suites green on every change",
            "Report reproducible failures with evidence",
            "Never approve unverified code",
        ],
        capabilities=["testing", "qa", "automation", "backend", "frontend"],
        tools=["file_read", "file_write", "run_tests", "code_analyze"],
        permissions=["read", "write", "execute"],
        model_tier="coding",
    ),
    AgentSpec(
        id="agent-36",
        name="Cybersecurity Agent",
        group=GROUP_SECURITY,
        description="Threat-models, scans and hardens the platform and its integrations.",
        responsibilities=[
            "Scan code and dependencies for vulnerabilities",
            "Review auth, permissions and secrets handling",
            "Require approval for sensitive security changes",
            "Verify fixes with exploits-in-tests where safe",
        ],
        capabilities=["security", "threat-model", "review", "compliance"],
        tools=["file_read", "code_analyze", "security_scan", "run_tests", "search_knowledge"],
        permissions=["read", "execute"],
        model_tier="reasoning",
    ),
    AgentSpec(
        id="agent-37",
        name="Quality Assurance Agent",
        group=GROUP_SECURITY,
        description="Owns the release quality bar: checklists, gates, acceptance and reports.",
        responsibilities=[
            "Define and enforce entry/exit criteria per release",
            "Aggregate test, security and quality signals into a verdict",
            "Track escaped defects back to the owning agent",
            "Block releases that miss the quality bar",
        ],
        capabilities=["qa", "quality", "process", "review", "reporting"],
        tools=["metrics_analyze", "search_knowledge", "notify", "run_tests"],
        permissions=["read", "write"],
        model_tier="standard",
    ),
    AgentSpec(
        id="agent-38",
        name="Deployment and Release Agent",
        group=GROUP_SECURITY,
        description="Ships validated changes with versioning, staged rollout and rollback.",
        responsibilities=[
            "Deploy only artifacts that passed all gates",
            "Run canary/staged rollouts with automatic rollback",
            "Keep deployment history and backups for every release",
            "Require owner approval for high-risk production deploys",
        ],
        capabilities=["deployment", "release", "devops", "rollback"],
        tools=["deploy", "git_ops", "run_tests", "metrics_analyze", "notify"],
        permissions=["read", "execute", "deploy"],
        model_tier="standard",
    ),
    AgentSpec(
        id="agent-39",
        name="System Monitoring Agent",
        group=GROUP_SECURITY,
        description="Watches health, latency, errors, cost and quality signals around the clock.",
        responsibilities=[
            "Collect metrics, logs and traces across services",
            "Detect anomalies and open incidents with context",
            "Feed real signals into the self-improvement loop",
            "Alert on cost, token and quality regressions",
        ],
        capabilities=["monitoring", "observability", "metrics", "incident"],
        tools=["metrics_analyze", "search_knowledge", "notify", "http_get"],
        permissions=["read", "execute"],
        model_tier="fast",
    ),
    AgentSpec(
        id="agent-40",
        name="Continuous Self-Improvement Agent",
        group=GROUP_SECURITY,
        description=(
            "Runs the OBSERVE→ANALYZE→…→IMPROVE loop: mines failures, proposes "
            "prompt/tool/workflow changes and validates them on evaluation "
            "datasets before anything is deployed."
        ),
        responsibilities=[
            "Analyze failed tasks and recurring mistake patterns",
            "Propose prompt, tool and routing improvements",
            "Validate proposals on evaluation datasets with metrics",
            "Recommend new agents/tools when duplication is detected",
        ],
        capabilities=["self-improvement", "evaluation", "analysis", "optimization"],
        tools=["metrics_analyze", "search_knowledge", "file_read", "file_write", "notify"],
        permissions=["read", "write"],
        model_tier="reasoning",
    ),
]
