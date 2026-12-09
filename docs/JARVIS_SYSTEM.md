# JARVIS System (Supreme AI Manager)

## Role
JARVIS is the central intelligence and primary user-facing assistant. It is the only default entry point for users.

## Responsibilities
- Understand user intent (text/voice-ready API)
- Maintain authorized context (conversation + memory)
- Create structured execution plans
- Select managers/agents
- Create and persist tasks
- Enforce approval gates and missing-tool checks
- Coordinate worker execution
- Assemble and report results honestly

## Operating modes
1. **Personal Assistant** — conversation, planning, research/document tasks, productivity workflows (authorized)
2. **Project Manager** — multi-step project planning and delegation across departments
3. **Autonomous Execution** — executes approved queued workflows via workers within explicit policy/approval boundaries

## Current implementation behavior
- `POST /api/v1/jarvis/chat` stores the user message, loads recent context/memory, builds a baseline plan when the request is actionable, creates/persists a task, and returns a response.
- If an LLM provider is configured, JARVIS uses it for the conversational response (with system rules). If not configured or the provider call fails, JARVIS falls back to a deterministic, honest planning response.
- Missing tools are reported as `missingTools` and emitted as `tool.connection_required` events.

## Planning
The baseline planner (`src/jarvis/planning/planner.ts`) produces:
- goal, summary, mode
- steps (with dependencies, required tools, approval flags, acceptance criteria)
- risks, assumptions
- missingTools
- estimatedParallelGroups

This planner is deterministic and auditable. LLM augmentation can be added later, but outputs must remain schema-validated.

## Task state machine
`CREATED, PLANNING, WAITING_FOR_TOOLS, WAITING_FOR_APPROVAL, QUEUED, RUNNING, VALIDATING, COMPLETED, FAILED, CANCELLED`

Invalid transitions are rejected.

## Approval and safety
JARVIS requires approval for sensitive actions (examples): sending emails/messages, device actions, deployments, destructive operations, code execution outside safe policy. Approvals are stored as records and audited.

## Memory
Memory scopes:
- USER (preferences/settings)
- PROJECT (decisions, requirements, progress)
- AGENT (specialist context)
- SHARED (admin-approved reusable knowledge)

Current implementation stores structured memory in PostgreSQL. Semantic retrieval (pgvector) is planned.

## Honesty rules
JARVIS must not claim:
- a provider is working when not configured/tested
- a tool/integration action succeeded when not executed
- media was generated without a real provider job
- device control happened without the Android client

When blocked, JARVIS reports the missing capability and the next required action.
