export type AttributionKind = 'agent' | 'human' | 'unknown';
export type Confidence = 'high' | 'medium' | 'low';
export type AgentId =
  | 'copilot'
  | 'claude-code'
  | 'cursor'
  | 'codex'
  | 'devin'
  | 'windsurf'
  | 'aider'
  | 'openhands'
  | 'jules'
  | 'gemini'
  | 'amazon-q'
  | 'cody'
  | 'tabnine'
  | 'other-agent';

export interface AttributionEvidence {
  rule: string;
  detail: string;
  confidence: Confidence;
}

export interface Attribution {
  kind: AttributionKind;
  confidence: Confidence;
  agent: AgentId | null;
  agentLabel: string | null;
  evidence: AttributionEvidence[];
  humanTouched: boolean;
}

export interface ChangedFile {
  path: string;
  added: number;
  deleted: number;
  binary: boolean;
  language: string;
}

export type HorizonKey = '7d' | '30d' | '90d' | '180d' | '365d';
export const HORIZONS: { key: HorizonKey; days: number }[] = [
  { key: '7d', days: 7 },
  { key: '30d', days: 30 },
  { key: '90d', days: 90 },
  { key: '180d', days: 180 },
  { key: '365d', days: 365 },
];

export type HorizonMap = Record<HorizonKey, number | null>;

export interface Finding {
  ruleId: string;
  weight: number;
  file: string;
  line: number;
  excerpt: string;
  message: string;
}

export interface UnitMetrics {
  id: string;
  sha: string;
  shas: string[];
  title: string;
  authorName: string;
  authorEmail: string;
  agentBranch: string | null;
  prNumber: number | null;
  mergedAt: string;
  ageDays: number;
  commits: number;
  mergeStyle: 'merge' | 'squash-or-direct';
  timeToMergeHours: number | null;
  attribution: Attribution;
  size: { added: number; deleted: number; filesChanged: number };
  files: ChangedFile[];
  testsTouched: boolean;
  survival: HorizonMap;
  rework: HorizonMap;
  reverted: boolean | null;
  revertedAt: string | null;
  revertSha: string | null;
  corrective: {
    commits30d: number;
    fixCommits: number;
    refactorCommits: number;
    revertCommits: number;
    otherCommits: number;
    fixPerThousandLines: number | null;
  };
  complexity: { before: number; after: number; delta: number; perKlocAfter: number | null };
  duplication: { beforePct: number | null; afterPct: number | null; deltaPct: number | null };
  hygiene: {
    weightedFindings: number;
    findingsIntroduced: number;
    perThousandLines: number;
    stillOpenAt90d: number | null;
    persistenceRate: number | null;
    findings: Finding[];
  };
  mrs: number | null;
  mrsComponents: {
    stability: number | null;
    correctness: number | null;
    structure: number | null;
    review: number | null;
  } | null;
  reworkLines30d: number | null;
  bill: { low: number; mid: number; high: number } | null;
}

export interface CostConfig {
  hourlyRate: number;
  minutesPerLine: number;
  currency: string;
}

export interface CohortRow {
  period: string; // YYYY-MM
  agentUnits: number;
  humanUnits: number;
  agentBillMid: number;
  humanBillMid: number;
  agentAdded: number;
  humanAdded: number;
  agentReworkRate: number | null;
  humanReworkRate: number | null;
}

export interface SurvivalPoint {
  horizon: HorizonKey;
  agent: number | null;
  human: number | null;
  agentN: number;
  humanN: number;
}

export interface AgentRow {
  agent: string;
  label: string;
  units: number;
  added: number;
  reworkRate30d: number | null;
  survival30d: number | null;
  revertRate: number | null;
  mrs: number | null;
  weightedFindingsPerKloc: number | null;
  billMid: number;
}

export interface RepoSummary {
  units: number;
  agentUnits: number;
  humanUnits: number;
  unknownUnits: number;
  unknownAttributionRate: number;
  addedLines: number;
  agentAddedLines: number;
  humanAddedLines: number;
  reworkRate30d: { agent: number | null; human: number | null };
  survival30d: { agent: number | null; human: number | null };
  revertRate: { agent: number | null; human: number | null };
  mrs: { overall: number | null; agent: number | null; human: number | null };
  bill: { low: number; mid: number; high: number } | null;
  billHumanBaseline: number | null;
  duplicationDensity: number | null;
  findingsPerKloc: { agent: number | null; human: number | null };
  testCoverageProxy: { agent: number | null; human: number | null };
  windowMonths: number;
  windowStart: string | null;
  windowEnd: string | null;
}

export interface RepoReport {
  schemaVersion: 1;
  engineVersion: string;
  generatedAt: string;
  repo: {
    name: string;
    path: string;
    defaultBranch: string;
    headSha: string;
    firstParentCommits: number;
  };
  config: CostConfig;
  summary: RepoSummary;
  survival: SurvivalPoint[];
  agents: AgentRow[];
  monthly: CohortRow[];
  units: UnitMetrics[];
  methodology: typeof import('./methodology.js').METHODOLOGY;
}

export interface AnalyzeOptions {
  /** How many months of first-parent history to analyze. Default 12. */
  months?: number;
  config?: Partial<CostConfig>;
  /** Maximum number of merge units to analyze (newest first). Default 400. */
  maxUnits?: number;
  now?: Date;
}
