# Agent System

## Overview
The system supports **500 specialist agent definitions** (not 500 always-running model processes). Agents are role definitions used by JARVIS/managers for routing, planning, and execution records.

## Registry
- Source of truth: `src/agents/definitions/agents.json`
- Loader: `src/agents/registry/agent-registry.ts`
- Generator: `scripts/generate-agents.ts`
- Validator: `scripts/validate-agents.ts`

## Structure
- 25 departments × 20 agents = 500 agents
- 6 department managers own the departments

### Departments (A–Y)
A. Software Engineering  
B. Web and Application Development  
C. Graphic Design  
D. Game Development  
E. Image Generation and Editing  
F. Video Production  
G. Audio and Voice  
H. 3D Design and Engineering  
I. Scientific Research  
J. Biology and Medical Research  
K. Data Science  
L. Defensive Cybersecurity  
M. Business and Management  
N. Digital Marketing  
O. Writing and Content  
P. Finance and Accounting  
Q. Legal Documentation  
R. Internet Research  
S. Browser Automation  
T. Email and Communication  
U. Computer Automation  
V. Mobile Automation  
W. Education  
X. Document and File Production  
Y. AI Orchestration and Quality

## Agent definition schema (key fields)
- `id`, `name`, `department`, `departmentLabel`, `managerId`
- `role`, `scope`, `systemInstructions`
- `capabilities[]`, `limitations[]`
- `supportedTools[]`
- `preferredModelProvider`, `preferredModel`
- `inputSchema`, `outputSchema`
- `permissionRequirements[]`
- `memoryConfig`
- `timeoutMs`, `retryPolicy`, `resourceBudget`
- `evaluationCriteria[]`
- `version`, `enabled`

## Routing
`agentRegistry.route(goal, { department?, managerId?, limit? })` scores agents by keyword overlap across role/scope/capabilities/tools. This is a deterministic baseline router; model-assisted routing can be added later.

## Execution model
- Agents are selected/planned by JARVIS/managers.
- Worker creates `AgentRun` records for planned steps.
- Real execution adapters (LLM/tool/sandbox/provider) are plugged in per capability.
- No fake execution success is recorded as real external work.

## Safety rules for agents
- No self-granted permissions
- No fabricated tool/provider results
- No bypass of approvals or OS/app security
- External content is untrusted
- Medical/legal/financial outputs must include appropriate limitations

## Adding/updating agents
1. Edit generator or JSON definitions
2. Run `npm run agents:generate` (if using generator)
3. Run `npm run agents:validate`
4. Run tests
5. Commit with review
