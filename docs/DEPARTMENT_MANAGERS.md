# Department Managers

JARVIS supervises 6 department managers. Managers receive assignments from JARVIS, break work into subtasks, select specialists, coordinate dependencies, validate outputs, and report back.

## 1. Development Manager (`development-manager`)
**Supervises:** software engineering, web/app development, defensive cybersecurity, AI orchestration/quality.  
**Typical work:** APIs, backend/frontend, DB schema, testing, security review, DevOps.

## 2. Creative Production Manager (`creative-manager`)
**Supervises:** graphic design, game dev, image generation/editing, video production, audio/voice, 3D.  
**Typical work:** branding, UI assets, image/video/audio production, 3D workflows.

## 3. Scientific Research Manager (`research-manager`)
**Supervises:** scientific research, biology/medical research, internet research.  
**Typical work:** literature review, source verification, evidence summaries, bioinformatics research support.

## 4. Data and Analytics Manager (`data-manager`)
**Supervises:** data science department.  
**Typical work:** SQL/Python analysis, statistics, ML evaluation, dashboards, forecasting.

## 5. Automation and Device Manager (`automation-manager`)
**Supervises:** browser automation, email/communication, computer automation, mobile automation.  
**Typical work:** approved browser workflows, email drafts/scheduling, desktop/mobile automation plans.

## 6. Business and Operations Manager (`business-manager`)
**Supervises:** business/management, digital marketing, writing/content, finance/accounting, legal documentation, education, document/file production.  
**Typical work:** business plans, marketing strategy, reports, finance models, legal-draft support, docs.

## Manager contract (runtime)
Each manager definition includes:
- `id`, `name`, `departmentKeys`
- description
- responsibilities
- supportedTaskTypes

See `src/managers/manager-registry.ts`.

## Delegation rules
- JARVIS may delegate to a manager for multi-specialist work.
- JARVIS may delegate directly to a specialist for narrow tasks.
- Managers must not bypass permissions, approvals, or security policies.
- All sensitive external actions remain approval-gated.
