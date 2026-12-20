import { INNOVATION_TOOL_CATALOG as TOOL_CATALOG, type InnovationAgentSpec as AgentSpec, type InnovationTeamCode as TeamCode } from './innovation-agents';
type InternalToolId = string;

export type EvidenceNote = {
  title: string;
  content: string;
  category?: string;
  evidenceStatus?: string;
};

export type ToolReceipt = {
  toolId: InternalToolId;
  toolName: string;
  scope: "supplied-text-only" | "shared-memory-only";
  status: "executed";
  observations: string[];
  limitation: string;
};

export type AgentOutput = {
  agentId: string;
  agentName: string;
  team: TeamCode;
  phase: string;
  method: string;
  stance: "hypothesis" | "opinion";
  artifact: Record<string, string>;
  thesis: string;
  finding: string;
  recommendation: string;
  experiment: string;
  risks: string[];
  unknowns: string[];
  toolReceipts: ToolReceipt[];
  reviewedPeerIds: string[];
  evidenceStatus: "unverified";
  engine: "internal-deterministic";
  inputSummary: string;
  revisionOf?: string;
};

export type RunRequest = {
  prompt: string;
  context?: string;
  phase: "draft" | "review" | "synthesis" | "decision" | "improvement";
  grantedTools: string[];
  projectMemory?: EvidenceNote[];
  peerArtifacts?: AgentOutput[];
  previousOutput?: AgentOutput;
};

type Signals = {
  fullText: string;
  prompt: string;
  context: string;
  constraints: string[];
  topTerms: string[];
  objective: string;
  subject: string;
  sampleWords: string[];
  memory: EvidenceNote[];
  peers: AgentOutput[];
  prior?: AgentOutput;
};

type Frame = {
  primary: string;
  evidence: string;
  gate: string;
  thesis: string;
  recommendation: string;
  experiment: string;
  risks: string[];
  unknowns: string[];
};

const STOP_WORDS = new Set((
  "a an and are as at be been being by can could did do does for from had has have how i if in into is it its may might must of on or our should so than that the their them then there these they this those to was we were what when where which who why will with would you your about using build create make design system project product user users task solution experience new different idea improve use work need want 50 agent agents ai"
).split(/\s+/));

const LOCAL_CLICHES = [
  "three-card feature grid", "gradient button", "AI-powered", "seamless experience", "one-stop shop",
  "revolutionary solution", "intuitive interface", "unlock the power", "single source of truth",
  "personalized dashboard", "next-generation platform", "frictionless onboarding",
];

function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9][a-z0-9'-]*/g) ?? []).filter((word) => word.length > 2 && !STOP_WORDS.has(word));
}

function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}

function compact(text: string, limit = 180): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  return normalized.length > limit ? `${normalized.slice(0, limit - 1).trimEnd()}…` : normalized;
}

function topTerms(text: string, limit = 7): string[] {
  const counts = new Map<string, number>();
  for (const word of tokenize(text)) counts.set(word, (counts.get(word) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([word]) => word);
}

function extractConstraints(text: string): string[] {
  const matches = text.match(/[^.!?\n]*(?:must|cannot|can't|should not|shouldn't|avoid|without|only|never|budget|deadline|limited to|no access)[^.!?\n]*(?:[.!?]|$)/gi) ?? [];
  return unique(matches.map((item) => compact(item, 160))).slice(0, 8);
}

function splitSentences(text: string): string[] {
  return text.split(/(?:\n+|(?<=[.!?])\s+)/).map((line) => line.replace(/^[-*\d.\s]+/, "").trim()).filter(Boolean);
}

function prepareSignals(spec: AgentSpec, request: RunRequest): Signals {
  const prompt = request.prompt.trim();
  const context = (request.context ?? "").trim();
  const fullText = [prompt, context].filter(Boolean).join("\n");
  const terms = topTerms(fullText, 9);
  const sentences = splitSentences(prompt);
  const objective = compact(sentences[0] ?? prompt, 220);
  const subjectTerms = terms.slice(0, 3);
  const subject = subjectTerms.length ? subjectTerms.join(" / ") : "the stated task";
  const memory = (request.projectMemory ?? []).slice(0, 8);
  const peers = (request.peerArtifacts ?? []).slice(0, 24);
  return {
    fullText,
    prompt,
    context,
    constraints: extractConstraints(fullText),
    topTerms: terms,
    objective,
    subject,
    sampleWords: unique(tokenize(fullText)).slice(0, 12),
    memory,
    peers,
    prior: request.previousOutput,
  };
}

function remembered(signals: Signals): string[] {
  if (signals.memory.length === 0) return ["No prior project memory was granted to this run; no precedent is assumed."];
  const promptTerms = new Set(tokenize(signals.fullText));
  const ranked = signals.memory.map((item) => {
    const noteTerms = tokenize(`${item.title} ${item.content}`);
    const overlap = noteTerms.filter((word) => promptTerms.has(word)).length;
    return { item, overlap };
  }).sort((a, b) => b.overlap - a.overlap);
  return ranked.slice(0, 3).map(({ item }) => `${item.title} [${item.category ?? "note"}/${item.evidenceStatus ?? "unverified"}]: ${compact(item.content, 180)}`);
}

function toolResult(tool: InternalToolId, signals: Signals): ToolReceipt {
  const text = signals.fullText;
  const terms = signals.topTerms;
  const sentences = splitSentences(text);
  const words = tokenize(text);
  const cliches = LOCAL_CLICHES.filter((phrase) => text.toLowerCase().includes(phrase));
  let observations: string[];
  let scope: ToolReceipt["scope"] = "supplied-text-only";
  let limitation = "Heuristic over supplied text; not an external lookup or measured test.";

  switch (tool) {
    case "lexical-scan":
      observations = [`${words.length} non-stopword tokens; prominent terms: ${terms.slice(0, 5).join(", ") || "none"}.`, `Explicit constraint sentences: ${extractConstraints(text).length}.`];
      break;
    case "constraint-extractor": {
      const found = extractConstraints(text);
      observations = found.length ? found : ["No explicit constraint phrase matched the local parser; manual confirmation is needed."];
      break;
    }
    case "assumption-ledger": {
      const facts = sentences.filter((line) => /\b(is|are|has|have|already|currently|configured|available)\b/i.test(line)).slice(0, 3);
      const assumptions = sentences.filter((line) => /\b(should|will|could|likely|best|must|want|plan|expect)\b/i.test(line)).slice(0, 3);
      observations = [`Supplied statements to verify: ${facts.join(" | ") || "none detected; do not infer facts."}`, `Proposal/expectation language: ${assumptions.join(" | ") || "none detected."}`];
      break;
    }
    case "anti-pattern-check":
      observations = cliches.length ? cliches.map((phrase) => `Local phrase match: “${phrase}”.`) : ["No phrase in the small local cliché list matched; this is not an originality guarantee."];
      limitation = "Small, disclosed local phrase list only; no competitor, web, patent, or design search.";
      break;
    case "divergence-matrix":
      observations = [`Change the actor: ${terms[0] ?? "requester"} serves a different stakeholder.`, `Change the mechanism: replace the default process around ${terms[1] ?? "the task"}.`, `Change the exchange: move effort, timing, or control to a different point.`];
      break;
    case "outcome-backchain":
      observations = [`Outcome anchor: ${compact(signals.objective, 120)}.`, "Backchain candidate: observable outcome → enabling behavior → minimum capability → evidence check."];
      break;
    case "analogy-matcher":
      observations = [`Candidate mechanism: treat ${terms[0] ?? "the core action"} like a field notebook—capture state before interpretation.`, `Transfer limit: analogy suggests a question, not domain equivalence.`];
      break;
    case "dependency-map":
      observations = [`Candidate sequence from supplied language: ${terms.slice(0, 4).join(" → ") || "input → action → output"}.`, "Ownership and ordering are inferred; validate with the system owner."];
      break;
    case "risk-grid":
      observations = [`Impact question: what is lost if ${terms[0] ?? "the primary outcome"} fails?`, "Likelihood is unmeasured; record an early warning and reversible mitigation before assigning probability."];
      break;
    case "novelty-heuristic": {
      const ratio = words.length ? unique(words).length / words.length : 0;
      observations = [`Supplied-text lexical variety ratio: ${ratio.toFixed(2)}.`, `Local cliché matches: ${cliches.length}; neither measure establishes originality.`];
      limitation = "Lexical/structural proxy only; not a uniqueness, patent, or competitor check.";
      break;
    }
    case "interaction-state-map": {
      const verbs = unique(words.filter((word) => /^(choose|select|submit|create|edit|review|approve|search|save|send|compare|assign|retry|open|close|share|delete|build|test|plan)/.test(word)));
      observations = [`Action words detected: ${verbs.slice(0, 6).join(", ") || "no explicit interaction verb"}.`, "Candidate states: idle → input → validation → outcome; add an error and recovery state where applicable."];
      break;
    }
    case "behavior-friction-map":
      observations = [`Effort/uncertainty terms to inspect: ${terms.slice(0, 4).join(", ") || "not specified"}.`, "Hypothesis only: observe where users pause, repeat, or abandon before attributing motivation."];
      break;
    case "accessibility-rules":
      observations = ["Check semantic names, keyboard order, focus visibility, contrast, target size, and error announcement.", "Offer reduced-motion and non-color status cues; validate with assistive technology and people, not only heuristics."];
      limitation = "Checklist prompts only; no rendered page or assistive-technology test was run.";
      break;
    case "architecture-slicer":
      observations = ["Candidate seams: interaction/input, policy/validation, orchestration, persistence, and reporting.", "Assign one owner and a replaceable contract at each seam; adapt to the actual deployment boundary."];
      break;
    case "threat-surface":
      observations = [`Sensitive/trust terms found: ${terms.filter((word) => /data|user|account|permission|secret|payment|health|identity|private|upload/.test(word)).join(", ") || "none detected by lexical scan"}.`, "Review actor, asset, entry point, least privilege, and recovery; absence of a keyword is not absence of risk."];
      break;
    case "workflow-graph":
      observations = ["Candidate control flow: trigger → validate → act → record → notify; branch to retry or human escalation on failure.", "Use idempotency for repeated side effects and bound retry count."];
      break;
    case "data-provenance-check":
      observations = [`User-supplied text: ${compact(signals.objective, 135)}.`, "All analysis produced here is an inference or hypothesis; no external source was fetched."];
      limitation = "No source retrieval or citation verification is configured.";
      break;
    case "scenario-matrix":
      observations = ["Compare a low-change, expected, and discontinuous scenario against the same user objective.", "Record driver, uncertainty, and a signal that would invalidate each path."];
      break;
    case "journey-map":
      observations = ["Candidate stages: trigger → orientation → action → confirmation → recovery or return.", "Validate handoffs with the operational owner; the map is not an observed user journey."];
      break;
    case "contrast-check":
      observations = ["Name the default being refused, the alternative being proposed, and the task-level consequence of each.", "Make error, focus, and selected states distinguishable without color alone."];
      break;
    case "complexity-budget":
      observations = ["No runtime or input scale was supplied; latency and memory are unknown.", "Measure a baseline on representative small, median, and worst-case inputs before optimizing."];
      limitation = "No code was executed or benchmarked.";
      break;
    case "evidence-gate":
      observations = ["Require a supplied source, reproducible experiment, or an explicit unknown label for every factual claim.", "A memory note is not independently verified merely because it is persistent."];
      break;
    case "memory-search":
      scope = "shared-memory-only";
      observations = remembered(signals);
      limitation = "Only the project notes supplied to this run were inspected; notes retain their stored evidence status.";
      break;
    case "audience-map":
      observations = [`Audience terms in request: ${terms.filter((word) => /user|customer|team|operator|admin|patient|student|creator|worker|business/.test(word)).join(", ") || "audience not explicitly identified"}.`, "Name excluded and indirectly affected groups before finalizing the design."];
      break;
    case "alternative-generator":
      observations = [`Alternative A: keep the current actor, change the mechanism around ${terms[0] ?? "the task"}.`, `Alternative B: keep the mechanism, change who controls ${terms[1] ?? "the decision"}.`, "Alternative C: remove one step and test whether the outcome remains achievable."];
      break;
    case "acceptance-criteria":
      observations = [`Pass condition: a user can complete the stated objective (${compact(signals.objective, 95)}) and observe the result.`, "Add one invalid-input, one permission-boundary, and one recovery check before release."];
      break;
    case "ethics-scan":
      observations = ["Review affected and absent stakeholders, consent, unequal error cost, appeal/recourse, and reversibility.", "Escalate high-impact or sensitive decisions to an accountable human reviewer."];
      break;
    case "prototype-spec":
      observations = [`Prototype question: can a representative person perform the core action related to ${terms[0] ?? "the objective"}?`, "Observe completion, hesitation, and recovery; define a stop condition before testing."];
      break;
    case "value-chain-map":
      observations = [`Trace: actor → job → proposed value → payer/cost bearer → adoption dependency.`, "No price, demand, or market-size evidence was supplied by this tool."];
      break;
    case "narrative-sequencer":
      observations = ["Sequence: prior condition → meaningful encounter → user choice → consequence → return or next action.", "Keep promised outcomes tied to evidence rather than an invented testimonial."];
      break;
    case "typography-role-scan":
      observations = ["Separate display, section title, body, data label, and annotation roles by reading task.", "Test real copy, language expansion, zoom, and line length before selecting type sizes."];
      break;
    case "color-role-check":
      observations = ["Assign semantic roles for surface, text, emphasis, success, warning, and failure.", "Add text/icon/state cues and measure actual contrast pairs; no contrast was measured here."];
      break;
    case "motion-purpose-check":
      observations = ["Keep motion only when it communicates a state change, relationship, or response.", "Specify a reduced-motion equivalent and allow users to interrupt nonessential movement."];
      break;
    case "test-case-builder":
      observations = ["Test a nominal case, malformed or unauthorized input, boundary condition, and recovery/retry path.", "These are proposed test cases; none has been executed by this tool."];
      break;
    case "market-unknowns":
      observations = ["Demand, prices, competitor capabilities, and market size require dated external evidence.", "Use discovery interviews, observed workarounds, or sourced public data before ranking opportunity claims."];
      limitation = "No live market or competitor source is configured.";
      break;
    case "failure-mode":
      observations = ["Consider unavailable dependency, invalid state, permission denial, partial completion, and delayed recovery.", "For each, name detection, containment, owner, and user communication."];
      break;
    case "reviewer-rubric":
      observations = ["Rubric weights: originality 25, technical execution 20, problem effectiveness 20, UX 15, reliability 10, scalability 10.", "Scores are heuristic evidence checks, not empirical outcomes or user research."];
      break;
    case "integration-contract":
      observations = ["Document producer/consumer, schema version, auth ownership, timeout, retry, idempotency, and error mapping.", "The named integration remains unconfigured until credentials and a real contract test exist."];
      break;
    default:
      observations = ["Tool identifier is not implemented for execution and was not run."];
      limitation = "Unavailable tool; do not treat a catalog label as an execution receipt.";
  }

  return { toolId: tool, toolName: TOOL_CATALOG[tool] ?? tool, scope, status: "executed", observations, limitation };
}

function buildFrame(id: string, s: Signals, receipts: ToolReceipt[]): Frame {
  const noun = s.subject;
  const objective = s.objective || "the requested outcome";
  const constraint = s.constraints[0] ? ` Constraint to preserve: ${s.constraints[0]}` : " No explicit hard constraint was parsed; confirm boundaries with the requester.";
  const evidence = `Input anchor: “${compact(objective, 140)}” (user-supplied; not independently verified).`;
  const gate = "Keep this as a hypothesis until a named owner checks it against the real task, evidence, and acceptance criteria.";
  const result = (primary: string, rec: string, experiment: string, risks: string[] = [], unknowns: string[] = []): Frame => ({
    primary, evidence, gate, thesis: primary, recommendation: rec, experiment, risks, unknowns: unique([...unknowns, "No external source, model provider, or live system was consulted."]),
  });
  const toolNotes = receipts.flatMap((receipt) => receipt.observations).slice(0, 3);
  const peerSummaries = s.peers.filter((item) => item.agentId !== id).slice(0, 5);
  const peerLine = peerSummaries.map((item) => `${item.agentName}: ${compact(item.recommendation, 115)}`).join(" | ");

  switch (id) {
    case "01": {
      const repeated = termsRepeated(s.fullText).slice(0, 4);
      return result(`Delete or question ${repeated.length ? `the repeated signals “${repeated.join("”, “") }”` : "one inherited default"} before adding another layer.`, `Keep only the conventions that protect a stated user or system invariant; replace the rest with one task-specific rule.`, "Compare the current flow with one version that removes the lowest-value repeated step; verify the original invariant still holds.", ["Removal can break an unrecorded expectation; capture a before/after acceptance check."], toolNotes);
    }
    case "02":
      return result(`Radical branch: make ${noun} work by changing who initiates it or where the value exchange happens, not by reskinning the current mechanism.`, "Prototype the most structurally different branch as a reversible, human-reviewed trial.", "Show two actors the same outcome through the existing mechanism and the altered mechanism; observe which prerequisite actually blocks adoption.", ["The bold branch is an untested hypothesis and may violate an unstated constraint."], toolNotes);
    case "03":
      return result(`Backchain from “${compact(objective, 110)}”: observable outcome → enabling user behavior → minimum capability → evidence that the capability worked.`, "Implement the earliest missing prerequisite first; do not build downstream automation before its input is credible.", "Check the earliest prerequisite with a manual end-to-end walkthrough and record one observable pass condition.", ["A downstream dependency may be absent or owned by another team."], toolNotes);
    case "04":
      return result(`Load-bearing assumption to test: that the proposed approach to ${noun} addresses the user's actual bottleneck.`, "Ask what evidence would make the team abandon this approach; preserve the strongest counter-case in the decision record.", "Run a counterexample review with the person most affected and ask them to demonstrate the current workaround.", ["A plausible counterexample is not proof of failure."], toolNotes);
    case "05":
      return result(`Alternative topology: isolate the decision/policy boundary from the interaction surface and the durable record, so each can change without rewriting the other.`, "Compare a single replaceable module against the current implied coupling before splitting into services.", "Draw one request path and one failure path across the proposed boundaries; reject any seam with no clear owner.", ["More boundaries can increase operational overhead without independent scaling needs."], toolNotes);
    case "06":
      return result(`Three conditional horizons for ${noun}: near-term keeps today's assumptions; middle-horizon changes one driver; far-horizon changes who can act or what counts as the product.`, "Preserve a near-term design option that can adapt when one named driver changes.", "Choose one supplied signal and define what observation would invalidate each scenario; gather dated evidence before calling it a trend.", ["All horizons are scenarios, not forecasts."], toolNotes);
    case "07":
      return result(`Transfer hypothesis: borrow the field-notebook rule—record a decision's context before compressing it into a conclusion—and apply that mechanism to ${noun}.`, "Map source roles to target roles, then test whether the added context reduces rework rather than adding ceremony.", "Take one recent decision and replay it with context-first capture; compare whether another person can reconstruct its rationale.", ["The source/target analogy may not hold under the actual workflow."], toolNotes);
    case "08": {
      const hard = s.constraints.filter((item) => /law|security|privacy|consent|accessib|safety|must not|cannot/i.test(item));
      return result(`Constraint inversion: classify each limit as physical/legal/safety, negotiated, or inherited habit. Preserve ${hard.length ? compact(hard[0] ?? "", 90) : "all verified safety and consent boundaries"}; challenge only the assumed layer.`, "Rewrite one assumed constraint as a question and test a compliant alternative mechanism.", "Ask the constraint owner to classify the limit and approve a reversible alternative before implementation.", ["A parser cannot determine legal or safety authority from wording alone."], toolNotes);
    }
    case "09":
      return result(`White-space hypothesis: inspect the handoff immediately before or after ${noun}; a neglected operator or person excluded from the brief may carry the hidden cost.`, "Interview or observe one excluded actor before treating the opportunity as a product direction.", "Map one real handoff, who performs it, and the workaround; count no market demand until observed evidence exists.", ["No customer or market data is available in this run."], toolNotes);
    case "10": {
      const matches = receipts.find((item) => item.toolId === "anti-pattern-check")?.observations ?? [];
      return result(`Originality audit: the local scan found ${matches.length ? matches.join(" ") : "no match in its small phrase list"} Structural uniqueness remains untested; differentiate the mechanism and user's role, not only the visual treatment.`, "Replace the most familiar mechanism with a task-specific interaction and state the benefit it enables.", "Compare the proposal against a user-provided alternative set; record the exact structural difference and its observable effect.", ["No web, competitor, trademark, or patent search was performed."], toolNotes);
    }
    case "11":
      return result(`Visual thesis: treat ${noun} as an annotated field instrument—visible rules, generous working space, one deliberate signal color, and editorial hierarchy.`, "Build composition around the task's evidence and control points; explicitly reject a template-led gradient/card hero.", "Place the densest real content into a rough monochrome layout first; verify hierarchy before selecting color or decoration.", ["The direction is a proposal; real brand and legibility testing remain open."], toolNotes);
    case "12":
      return result(`Interaction grammar: make the task a sequence of inspectable states—brief → route preview → run → evidence ledger—with a visible pause/recovery path.`, "Let the operator inspect selected agents and permission limits before execution rather than hiding routing behind a single button.", "Prototype one task with keyboard-only input; verify focus order, status announcements, error recovery, and narrow-screen behavior.", ["A route preview must not imply external tools are available."], toolNotes);
    case "13":
      return result(`Friction hypothesis: the highest uncertainty is likely between stating ${noun} and trusting what the system actually did; expose work receipts at that moment.`, "Show the evidence source, execution mode, and unknowns beside the result so confidence is earned rather than persuaded.", "Observe where a first-time operator pauses or reopens details; ask what evidence would resolve that uncertainty.", ["This is not a psychological diagnosis or observed user research."], toolNotes);
    case "14":
      return result(`Scene sequence: before—an unresolved ${noun} brief; encounter—the relevant specialists expose different lenses; consequence—the operator sees a decision with dissent and unknowns; return—the next test has an owner.`, "Visualize the change in user understanding at each scene, not a fictional success testimonial.", "Storyboard one task from intake through one human decision; remove any scene that promises an outcome without evidence.", ["No customer story or result has been supplied."], toolNotes);
    case "15":
      return result(`Typography system: use a bookish display voice for editorial decisions, a neutral readable text face for working copy, and monospaced labels only for identifiers and execution evidence.`, "Establish hierarchy through measure, weight, spacing, and explicit labels; do not rely on one universal font or tiny all-caps text.", "Test long agent names, dense task output, zoom, and language expansion in the actual rendered interface.", ["No font rendering, readability, or user testing was performed."], toolNotes);
    case "16":
      return result(`Semantic color system: warm paper for the work surface, near-black for primary text, a restrained ember for action/attention, and separate status marks paired with words and symbols.`, "Reserve strong color for meaning; keep success, warning, failure, selection, and focus distinguishable without color.", "Measure every foreground/surface pair at actual sizes and test a grayscale view before release.", ["Contrast has not been measured; this is not a WCAG conformance claim."], toolNotes);
    case "17":
      return result(`Motion grammar: animate only route changes, task-stage completion, and disclosure of evidence; each movement must explain a state transition.`, "Prefer short, interruptible transitions and an equivalent static progress description.", "Disable nonessential motion and verify that every status change remains understandable through text and focus announcements.", ["No timing or frame-rate measurement has been made."], toolNotes);
    case "18":
      return result(`Spatial model: keep agent teams as a navigable index and place active execution on a single readable timeline; depth should express dependency, not decoration.`, "Use a flat, keyboard-navigable sequence as the primary interface; reserve spatial metaphors for an optional map.", "Ask a user to locate a dependency and return to the task using only the linear representation.", ["No immersive hardware or spatial input is assumed."], toolNotes);
    case "19":
      return result(`Alternative paths: provide keyboard navigation, semantic headings, announced task status, text labels for every visual state, and a reduced-motion progress view.`, "Make the task's essential action possible without pointer, color discrimination, animation, or a hover-only reveal.", "Audit the built page with keyboard and screen-reader checks, then test with people using assistive technology.", ["This heuristic plan is not certification or disabled-user research."], toolNotes);
    case "20":
      return result(`System rule: preserve an editorial paper/ink base and a single purposeful signal color; component variation is allowed only when it clarifies a different task or state.`, "Define tokens for surface, text, rule, focus, and status, then document intentional exceptions instead of rounding every surface by default.", "Render the same component in default, error, focus, disabled, dense, and narrow-width states before calling it reusable.", ["A system can homogenize the work if every team is forced into one component shape."], toolNotes);
    case "21":
      return result(`Boundary map: UI owns operator intent; route/policy owns selection and permissions; specialist runners own bounded analysis; PostgreSQL owns durable history and evidence state.`, "Keep runners side-effect-free and provider adapters replaceable behind an explicit execution interface.", "Trace a single request through validation, agent run, persisted output, and visible error; inject failure at each boundary.", ["Scale requirements and production infrastructure are not supplied."], toolNotes);
    case "22":
      return result(`AI control boundary: this proposal must distinguish configured model capability from deterministic local execution, isolate untrusted output, and gate every tool by grants.`, "Do not label a specialist run as an LLM call unless a provider adapter, key, metering, and test are present.", "Run a policy test with a disabled agent, ungranted tool, untrusted instruction, and missing provider configuration.", ["No provider or model endpoint is configured in this environment."], toolNotes);
    case "23":
      return result(`Algorithm hypothesis: use a two-pass approach—cheap local parsing to narrow candidates, then a bounded verification pass over only the relevant records.`, "Define data size and correctness invariant before selecting an index, cache, or parallel strategy.", "Benchmark representative small, median, and worst-case inputs; compare output correctness and resource use against a baseline.", ["No implementation or benchmark was supplied."], toolNotes);
    case "24":
      return result(`Vertical slice: one operator submits a bounded task, sees enabled specialists and grants, receives staged results, then inspects a persisted decision and evidence-labeled memory.`, "Ship one full request-to-database-to-visible-result path before expanding integrations or adding more modes.", "Exercise empty input, disabled agents, one failed run, partial output, repeat submission, and a completed task in an integration test.", ["No source repository or deployment topology is implied by this recommendation."], toolNotes);
    case "25":
      return result(`Performance budget: measure route-selection time, specialist duration, DB writes, response payload size, and the slowest reviewer stage separately.`, "Set an operator-visible latency budget only after measuring a representative run; cap the number of parallel agents per mode.", "Record p50/p95 across repeated tasks and inspect the largest run payload before optimizing a specific bottleneck.", ["No runtime benchmark was executed; current speed is unknown."], toolNotes);
    case "26":
      return result(`Threat model: task text is untrusted; agents must not see secrets, execute arbitrary code, or write state; the orchestrator alone controls database and permission changes.`, "Intersect each requested tool with its agent allow-list, reject disabled agents, and treat generated output as untrusted data.", "Test prompt injection in task/context, unknown tool grants, cross-task memory access, and partial failure before production use.", ["This is a design review, not a penetration test or security certification."], toolNotes);
    case "27":
      return result(`Recoverable workflow: validate → route → create queued attempts → execute independent drafts in parallel → review → synthesize → persist; bound retries and expose partial results.`, "Use idempotent task/run identifiers and a human approval boundary before any external side effect.", "Force a runner error and a database timeout; confirm that successful peer outputs remain visible and failures can be retried safely.", ["No queue or external action integration is configured."], toolNotes);
    case "28":
      return result(`Signal ledger: the only observed inputs are the user's supplied words; repeated terms are lexical signals, not evidence of user behavior or causal patterns.`, "Request a dated dataset with collection method and relevant confounders before drawing an insight.", "Define the analysis that could disconfirm the suspected relationship, then reproduce it on a held-out sample.", ["No dataset or measurements were attached."], toolNotes);
    case "29":
      return result(`Integration contract: name producer and consumer, schema version, credential owner, timeout, retry/idempotency rules, error mapping, and test fixture before connecting ${noun}.`, "Hide provider-specific fields behind an adapter and keep external calls server-side with explicit grants.", "Use a contract test against a sandbox or controlled fixture; verify timeout and duplicate-delivery handling.", ["No third-party endpoint or credential is configured."], toolNotes);
    case "30":
      return result(`Test oracle: verify the nominal task path, malformed input, permission rejection, empty agent set, one specialist failure, and a retry that does not duplicate the decision.`, "Separate test design from execution evidence; mark each case unrun until a test command records its result.", "Automate the first failure-injection case and retain the exact request and expected response as a regression fixture.", ["No test suite was executed by this specialist."], toolNotes);
    case "31":
      return result(`Research ledger: split “${compact(objective, 90)}” into answerable claims, assign each a source type and date requirement, and leave unsupported rows explicitly unknown.`, "Gather primary sources first, record URL/date/author/method, and keep interpretation separate from source text.", "Verify one high-consequence claim against an authoritative primary source before using it in a decision.", ["No live web research or source verification was performed; no citation is fabricated."], toolNotes);
    case "32":
      return result(`Market wedge hypothesis: inspect a non-customer who currently solves ${noun} through a workaround; the wedge is valuable only if the workaround has a real cost.`, "Validate the job, substitute, and urgency with discovery evidence before choosing a segment or claiming demand.", "Interview or observe a small, deliberately varied set of people; record behavior and counterexamples rather than leading opinions.", ["No customer evidence, market size, pricing, or demand data is connected."], toolNotes);
    case "33":
      return result(`Teardown framework: compare user/job, workflow, proof, control, pricing evidence, switching cost, and failure recovery only for competitors named with dated sources.`, "Keep every competitor cell blank or marked unknown until a source and observation date are attached.", "Select one user job and fill the matrix from current public documentation or hands-on tests; archive source references.", ["No competitor list or live search source was provided."], toolNotes);
    case "34":
      return result(`Value chain: identify who receives ${noun}, who pays, who bears operating cost, and whose incentive could obstruct adoption.`, "Keep revenue and margin as open variables until price, acquisition, support, and delivery costs are evidenced.", "Test the riskiest payer/value assumption with an observable commitment or costed pilot rather than stated enthusiasm alone.", ["No financial data or unit economics were supplied."], toolNotes);
    case "35":
      return result(`Product hypothesis: for a named user with a costly ${noun} problem, the smallest promise is one observable improvement in a single workflow.`, "Protect a learning milestone before roadmap expansion; adoption and value remain hypotheses until users act.", "Test a low-fidelity version against the current workaround and record completion, repeat use, and a reason to stop.", ["The target user and evidence of demand are not yet established."], toolNotes);
    case "36":
      return result(`Agency map: list who chooses, who is observed, who bears an error, who can refuse, and who can appeal in the ${noun} workflow.`, "Expose consent and recourse at the point of decision; do not infer individual traits to optimize behavior.", "Walk through the worst plausible error with an affected stakeholder and verify that correction and appeal are reachable.", ["No stakeholder interviews or individual behavioral data were supplied."], toolNotes);
    case "37":
      return result(`Scientific framing: state the proposed mechanism for ${noun}, the observable outcome, the alternative explanation, and the evidence tier still missing.`, "Treat a mechanism as a hypothesis until a suitable primary study or reproducible experiment is reviewed by a domain expert.", "Design a controlled test with a disconfirming result, an appropriate comparator, and an ethical review where needed.", ["No literature search, study, or scientific consensus was checked."], toolNotes);
    case "38":
      return result(`Conditional forecast: if the supplied driver persists, one path becomes more likely; if it reverses, retain an alternative plan and watch a dated indicator.`, "Attach a time horizon and confidence rationale to every scenario; do not promote a narrative into a trend.", "Choose one observable signal and revisit the scenario at a fixed date with updated sourced evidence.", ["No live trend feed or dated signal was supplied."], toolNotes);
    case "39":
      return result(`Priority risk: partial or incorrect ${noun} can propagate before an operator notices; detect it at the first state boundary and preserve a rollback path.`, "Rank qualitative impact, likelihood assumptions, and detectability separately; set an early-warning owner.", "Simulate one failure at the boundary, verify containment and user communication, and record recovery time.", ["Severity and likelihood are qualitative; no measured probability is available."], toolNotes);
    case "40":
      return result(`Adjacency hypothesis: reuse only a capability explicitly present in the brief for a neighboring job with a distinct beneficiary; do not confuse technical reuse with market demand.`, "Select the adjacency with the shortest evidence path and defer expansion until the adoption gate is tested.", "Run a small test with one adjacent user and an observable job outcome before committing to a new segment.", ["No market size, customer discovery, or capability inventory was independently verified."], toolNotes);
    case "41":
      return result(`Prototype specification: build the cheapest artifact that lets a representative person attempt the core ${noun} action and exposes the most consequential assumption.`, "Prototype the learning surface, not the full product; decide in advance what evidence stops or redirects the effort.", "Observe one task end-to-end, recording errors, questions, and recovery without claiming the prototype already exists.", ["No artifact was generated or participant test performed by this engine."], toolNotes);
    case "42":
      return result(`Three distinct directions: (1) keep the actor, change the mechanism; (2) keep the mechanism, transfer control; (3) remove a step and test whether the outcome survives.`, "Compare directions by user value, reversibility, and what each gives up; discard variants that differ only in surface styling.", "Put one concept from each structural branch in front of a user and ask them to complete the same task.", ["No user preference or originality comparison was measured."], toolNotes);
    case "43":
      return result(`Fusion: combine the precision of a scientific lab notebook with the legibility of an editorial margin—capture observations, interpretation, dissent, and decision as separate layers.`, "Keep the borrowed mechanisms distinct until a shared task proves the fusion reduces cognitive or operational cost.", "Test one cross-discipline artifact with an expert from each source domain; ask where the mapping breaks.", ["The analogy is a creative hypothesis, not validated domain equivalence."], toolNotes);
    case "44":
      return result(`Journey architecture: make the handoffs explicit from first signal through orientation, action, confirmation, exception, and return; show backstage ownership beside each stage.`, "Design recovery and human contact as first-class stages rather than a footer after the happy path.", "Walk a real operator through both the nominal and failure journeys and verify who owns every handoff.", ["Operational staffing and support capacity are not confirmed."], toolNotes);
    case "45":
      return result(`Pre-mortem: assume ${noun} fails after launch because an upstream assumption was wrong, a permission boundary leaked, or a partial result appeared complete; trace the cascade.`, "Stop the cascade at the first irreversible action; keep a kill switch, owner, and truthful user-facing status.", "Run a tabletop failure drill with one dependency unavailable and one incorrect result; verify detection, rollback, and escalation.", ["This scenario is not an executed simulation or probability estimate."], toolNotes);
    case "46":
      return result(`Harm surface: examine the person least able to refuse, the person bearing the cost of an error, and the person missing from the decision room.`, "Require consent, appeal, reversibility, and human review before a high-impact or sensitive action.", "Have an affected stakeholder trace how to refuse, correct, and appeal the worst plausible outcome.", ["This is advisory; legal, domain, and affected-community review may still be required."], toolNotes);
    case "47": {
      const target = peerSummaries[0]?.recommendation ?? `the central promise to improve ${noun}`;
      return result(`Counterexample: ${compact(target, 150)} could fail when the user has a conflicting incentive, an unavailable dependency, or an input the proposal treats as reliable.`, "Do not discard the concept yet; test the load-bearing promise with the person and condition most likely to break it.", "Write a pass/fail observation before the test; if the counterexample occurs, revise the mechanism rather than polishing the presentation.", ["Critique is a falsification attempt, not proof that the proposal fails."], toolNotes);
    }
    case "48": {
      const n = s.peers.length;
      return result(`Quality gate: ${n} peer artifact(s) are available; evidence, accessibility, reliability, and acceptance checks remain distinct from a polished narrative.`, "Request revision for unsupported claims or missing safety/accessibility gates; do not trade correctness for originality.", "Use the weighted 100-point rubric after synthesis and require a new evidence note for any revised claim.", ["This preliminary review is heuristic and is not a test execution."], toolNotes);
    }
    case "49": {
      const candidates = peerSummaries.slice(0, 4);
      const combined = candidates.length
        ? candidates.map((item) => `${item.agentName}: ${compact(item.recommendation, 120)}`).join(" / ")
        : "No peer outputs were supplied; preserve the specialist's standalone recommendation.";
      const dissent = candidates.length > 1 ? `Keep these lenses distinct until tested: ${candidates.map((item) => item.agentName).join(", ")}.` : "No independent disagreement is available in this run.";
      return result(`Synthesis from supplied artifacts: ${combined}`, "Take the smallest recommendation compatible with the task and its constraints; preserve other directions as alternatives rather than inventing consensus.", "Have the task owner choose the unresolved tradeoff, then attach evidence or an experiment to the chosen direction.", ["Synthesis compresses outputs and can hide nuance; inspect the original run ledger."], [dissent, ...toolNotes]);
    }
    case "50": {
      const synthesis = s.peers.find((item) => item.agentId === "49");
      const reviewer = s.peers.find((item) => item.agentId === "48");
      const safety = s.peers.find((item) => item.agentId === "46" || item.agentId === "26" || item.agentId === "39");
      const defer = Boolean(safety && /human review|unknown|unverified|high-impact|not configured/i.test(`${safety.recommendation} ${safety.unknowns.join(" ")}`));
      const recommendation = synthesis?.recommendation ?? s.peers[0]?.recommendation ?? "Return the bounded specialist artifact to the task owner for review.";
      return result(`Governance decision: ${defer ? "defer any external or high-impact action and request accountable human review" : "proceed only to a bounded, reversible validation step"}; the system has no authority to publish, spend, or change external state.`, `Basis: ${compact(recommendation, 155)}${reviewer ? ` Quality note: ${compact(reviewer.recommendation, 90)}` : ""}`, "Name an owner, evidence required, and stop condition before implementation or external commitment.", ["No external action is authorized; all factual claims remain source-bound."], ["Provider, market, and live-system capabilities remain unconfigured.", ...toolNotes]);
    }
    default:
      return result(`Apply ${noun} as a focused lens on “${compact(objective, 110)}”.`, "Preserve explicit constraints and test the recommendation against the task owner's actual acceptance criteria.", "Review the recommendation with one concrete input and record whether the predicted outcome occurred.", ["Specialist frame is not an externally validated conclusion."], toolNotes);
  }
}

function termsRepeated(text: string): string[] {
  const counts = new Map<string, number>();
  for (const word of tokenize(text)) counts.set(word, (counts.get(word) ?? 0) + 1);
  return [...counts.entries()].filter(([, count]) => count > 1).sort((a, b) => b[1] - a[1]).map(([word]) => word);
}

export function buildSpecialistInput(spec: AgentSpec, signals: { prompt: string; context?: string }): Record<string, unknown> {
  const fullText = [signals.prompt, signals.context ?? ""].filter(Boolean).join("\n");
  return {
    task: signals.prompt,
    context: signals.context ?? "",
    constraints: extractConstraints(fullText),
    [spec.inputField]: compact(fullText, 1200),
  };
}

export function executeSpecialist(spec: AgentSpec, request: RunRequest): AgentOutput {
  const signals = prepareSignals(spec, request);
  const permitted = spec.tools.filter((tool) => request.grantedTools.includes(tool));
  const receipts = permitted.map((tool) => toolResult(tool, signals));
  const frame = buildFrame(spec.id, signals, receipts);
  const artifact = {
    [spec.outputFields[0]]: frame.primary,
    [spec.outputFields[1]]: frame.evidence,
    [spec.outputFields[2]]: frame.gate,
  };
  const previousNote = request.previousOutput
    ? `Revision pass: responded to the previous artifact from ${request.previousOutput.agentName}; inspect the saved attempts to compare revisions.`
    : undefined;
  const extraUnknowns = [
    ...(signals.constraints.length ? [] : ["No explicit constraints were parsed; request confirmation before treating absence as permission."]),
    ...(permitted.length < spec.tools.length ? [`${spec.tools.length - permitted.length} profile tool(s) were not granted and were not run.`] : []),
  ];
  return {
    agentId: spec.id,
    agentName: spec.name,
    team: spec.team,
    phase: request.phase,
    method: spec.method,
    stance: spec.id === "46" || spec.id === "48" || spec.id === "50" ? "opinion" : "hypothesis",
    artifact,
    thesis: frame.thesis,
    finding: frame.primary,
    recommendation: frame.recommendation,
    experiment: frame.experiment,
    risks: frame.risks,
    unknowns: unique([...frame.unknowns, ...extraUnknowns, ...(previousNote ? [previousNote] : [])]),
    toolReceipts: receipts,
    reviewedPeerIds: signals.peers.map((peer) => peer.agentId),
    evidenceStatus: "unverified",
    engine: "internal-deterministic",
    inputSummary: compact(signals.objective, 180),
    ...(request.previousOutput ? { revisionOf: request.previousOutput.agentId } : {}),
  };
}

export type InnovationScore = {
  total: number;
  dimensions: {
    originality: number;
    technicalExecution: number;
    problemEffectiveness: number;
    userExperience: number;
    reliability: number;
    scalability: number;
  };
  weights: { originality: 25; technicalExecution: 20; problemEffectiveness: 20; userExperience: 15; reliability: 10; scalability: 10 };
  method: "heuristic-evidence-proxy";
  limitation: string;
  needsImprovement: boolean;
  improvementPasses: number;
};

function cap(value: number, maximum: number): number {
  return Math.max(0, Math.min(maximum, Math.round(value)));
}

export function scoreInnovationOutputs(outputs: AgentOutput[], improvementPasses = 0): InnovationScore {
  const ids = new Set(outputs.map((item) => item.agentId));
  const teams = new Set(outputs.map((item) => item.team));
  const methods = new Set(outputs.map((item) => item.method));
  const hasTest = outputs.some((item) => item.experiment.length > 45);
  const hasEvidenceGate = outputs.some((item) => ["31", "37", "48"].includes(item.agentId));
  const hasSafetyReview = outputs.some((item) => ["26", "39", "45", "46"].includes(item.agentId));
  const hasAccessibility = outputs.some((item) => item.agentId === "19" || item.toolReceipts.some((receipt) => receipt.toolId === "accessibility-rules"));
  const hasSynthesis = ids.has("49");
  const originality = cap(11 + Math.min(8, methods.size * 1.2) + Math.min(6, teams.size * 1.5), 25);
  const technicalExecution = cap(9 + Math.min(7, [...ids].filter((id) => ["21", "22", "23", "24", "25", "26", "29", "30"].includes(id)).length * 1.4) + (hasTest ? 2 : 0) + (hasEvidenceGate ? 2 : 0), 20);
  const problemEffectiveness = cap(10 + Math.min(6, methods.size * 0.7) + (outputs.some((item) => item.finding.length > 100) ? 2 : 0) + (hasTest ? 2 : 0), 20);
  const userExperience = cap(6 + Math.min(6, [...ids].filter((id) => ["11", "12", "13", "14", "18", "19", "36", "44"].includes(id)).length * 1.2) + (hasAccessibility ? 3 : 0), 15);
  const reliability = cap(3 + (hasSafetyReview ? 3 : 0) + (ids.has("30") ? 2 : 0) + (ids.has("48") ? 2 : 0), 10);
  const scalability = cap(3 + Math.min(4, teams.size) + (ids.has("21") || ids.has("20") ? 2 : 0) + (hasSynthesis ? 1 : 0), 10);
  const dimensions = { originality, technicalExecution, problemEffectiveness, userExperience, reliability, scalability };
  const total = Object.values(dimensions).reduce((sum, value) => sum + value, 0);
  return {
    total,
    dimensions,
    weights: { originality: 25, technicalExecution: 20, problemEffectiveness: 20, userExperience: 15, reliability: 10, scalability: 10 },
    method: "heuristic-evidence-proxy",
    limitation: "Automated evidence-presence heuristic only; not an empirical quality, originality, safety, accessibility, or user-outcome measurement.",
    needsImprovement: total < 80,
    improvementPasses,
  };
}
