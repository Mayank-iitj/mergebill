export const ENGINE_VERSION = '1.0.0';

export const DEFAULT_CONFIG = {
  hourlyRate: 85,
  minutesPerLine: 4,
  currency: 'USD',
} as const;

export const HORIZON_DAYS = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
  '180d': 180,
  '365d': 365,
} as const;

export const MRS_WEIGHTS = {
  stability: 0.4,
  correctness: 0.25,
  structure: 0.2,
  review: 0.15,
} as const;

/** Linear anchors: value at anchorMax maps to 100, 0 maps to 0, clipped to [0, 100]. */
export const ANCHORS = {
  reworkRate30d: 0.5,
  findingsPerKloc: 20,
  duplicationDeltaPct: 10,
  complexityDeltaPerKloc: 20,
  prSizeAdded: 1000,
  commitsPerPr: 20,
  timeToMergeHours: 168,
  complexityPerKloc: 60,
  duplicationDensityPct: 30,
} as const;

export const METHODOLOGY = {
  engineVersion: ENGINE_VERSION,
  horizonDays: HORIZON_DAYS,
  mrsWeights: MRS_WEIGHTS,
  anchors: ANCHORS,
  bill: {
    formula:
      'perChange = (reworkLines30d + revertLines) * minutesPerLine / 60 * hourlyRate',
    range: [0.75, 1.0, 1.5] as [number, number, number],
    reworkLineDefinition:
      'lines added by a unit that are modified or deleted within 30 days of merge',
    revertLineDefinition:
      'all lines added by a unit that was reverted within 30 days of merge',
  },
  attribution: {
    order: [
      'commit trailer (Co-authored-by / Generated-by) matching a known agent identity -> high confidence',
      'bot or agent author identity (name/email) -> high confidence',
      'generator signature line in commit message -> high confidence',
      'branch prefix of the merged PR (copilot/, cursor/, codex/, devin/, claude/, aider/, sweep/, jules/) -> medium confidence',
      'label metadata supplied by the GitHub integration (ai-generated, copilot, ...) -> medium confidence',
      'no agent signal -> human (medium confidence; absence-based classification)',
    ],
    note:
      'Human edits to an agent unit keep the unit attributed to the agent and set humanTouched=true. Every classification lists the exact rules that fired.',
  },
  metrics: {
    lineSurvival:
      'S(t) = lines added by the unit still present and unmodified at t days after merge / lines added. Measured with git blame (-M -C) at the first-parent snapshot at merge time + t; renames are followed. Null until horizon matures.',
    reworkRate: 'R(t) = 1 - S(t)',
    revertRate:
      'units with a later first-parent commit containing "This reverts commit <sha>" within 30 days / merged units',
    correctiveMaintenance:
      'first-parent commits within 30 days that touch the same files as the unit, classified by conventional-commit prefix; counted per 1,000 added lines',
    complexity:
      'cyclomatic complexity = 1 + decision points (if, elif, for, while, case, catch, &&, ||, ternary). Summed per touched source file at the parent and at the merge commit.',
    duplication:
      'token-shingle duplication: 25-token windows occurring at two or more distinct locations within the touched files; duplicate token percentage reported before/after',
    hygiene:
      'deterministic pattern rules on added lines (console.log, debugger, TODO/FIXME, explicit any, empty catch, @ts-ignore, bare except, hardcoded secret patterns). Weighted: secret=5, debugger/empty-catch/bare-except=3, @ts-ignore=2, others=1. Test files excluded.',
    mrs:
      'MRS = 100 x (0.40*stability + 0.25*correctness + 0.20*structure + 0.15*review), renormalised over the components that exist; anchor(v, max) = clamp(v / max * 100, 0, 100). stability = min(100, 0.7*anchor(rework@30d, 50%) + 0.3*(100 if reverted else 0)). correctness = anchor(weightedFindingsPerKloc, 20) when 90d persistence does not exist yet, otherwise 0.6*anchor(weightedFindingsPerKloc, 20) + 0.4*clamp(persistenceRate*100, 0, 100). structure = mean of the non-null parts among anchor(max(0, duplicationDeltaPct), 10) and anchor(max(0, complexityDeltaPerKloc), 20); null if neither exists. review = weighted mean of anchor(added, 1000) at 0.50, anchor(commits, 20) at 0.25 and anchor(timeToMergeHours, 168) at 0.25 (the first two are renormalised when timeToMergeHours is null). Components and MRS are rounded to 1 dp. Null until the 30-day horizon matures.',
    bill:
      'perChange = (reworkLines30d + revertLines) * minutesPerLine / 60 * hourlyRate, where reworkLines30d = linesAdded * reworkRate30d (the share of added lines modified or deleted within 30 days) and revertLines = linesAdded if the change was reverted within 30 days, else 0. A change bill is one-time labour already spent on that change, not a monthly rate. Range: 0.75x (low) and 1.5x (high) of mid. Repository monthly bill = sum of matured per-change mid bills / windowMonths (minimum 1), rounded to 2 dp; workspace monthly bill = sum of repository monthly bills. Both assumptions are editable in settings.',
    humanBaseline:
      'the same bill and MRS formulas computed over human-attributed units, used as the comparison baseline',
    aggregates:
      'repo MRS is the line-weighted mean over matured units; survival uses pooled lines (sum of surviving lines / sum of added lines), not the mean of ratios; repo bill is the window total amortised over windowMonths; workspace bill is the sum of repo monthly bills',
    unknown:
      'medium-confidence units are included in the agent cohort and labeled; units with no attribution signal are human; confidence is always displayed next to the label',
  },
} as const;
