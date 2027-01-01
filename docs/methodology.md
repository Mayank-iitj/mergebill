# Methodology

Every number MergeBill shows is defined here. Nothing in this document is a summary of a model: the formulas are the code in `packages/engine/src`, and the `METHODOLOGY` constant exported from `packages/engine/src/methodology.ts` is embedded in every report, served at `GET /api/methodology`, and rendered on `/dashboard/methodology`.

Engine version: **1.0.0**.

---

## 1. What is measured

MergeBill analyses **merged changes** on the first-parent history of the default branch inside a time window (default 12 months, capped by `--max-units`).

A **change unit** is one first-parent commit that modified files:

- a merge commit (`git merge` / merged pull request) — its commit set is the merge commit plus its second-parent ancestors back to the merge base;
- a squash commit or direct push — its commit set is the single commit.

Changes are attributed to an author type, then tracked forward in time. For each horizon *t* ∈ {7, 30, 90, 180, 365} days after the merge the engine checks whether the lines the change added are still present in the first-parent snapshot at `merge + t` days.

Nothing is predicted. Every value is either a measurement (`null` until it exists), an explicit assumption (hourly rate, minutes per line), or a published transform of a measurement (MRS, bill).

---

## 2. Attribution

Attribution answers "who wrote this change" with an ordered list of deterministic rules over commit metadata. The rules are evaluated in order; **every** rule that fires is recorded with a confidence level and shown on the change page. No machine learning, no embeddings, no heuristics outside the registry.

| # | Rule | Source | Confidence |
| --- | --- | --- | --- |
| 1 | Commit trailer (`Co-authored-by`, `Generated-by`) matching a known agent identity | Commit messages in the unit | High |
| 2 | Bot or agent author identity in the author name or email | Commit headers | High |
| 3 | Generator signature line in the commit message | Commit messages | High |
| 4 | Branch prefix of the merged pull request (`copilot/`, `cursor/`, `codex/`, `devin/`, `claude/`, `aider/`, `sweep/`, `jules/`, …) | Branch name recorded in the merge commit | Medium |
| 5 | Integration labels (`ai-generated`, `copilot`, …) supplied by a GitHub integration | Pull-request metadata | Medium |
| 6 | No agent signal | — | Human, medium confidence (absence-based) |

**Agent registry.** Agent identities are versioned literal patterns (emails, bot names, trailers, signatures, branch prefixes, labels) in `packages/engine/src/attribution.ts`. The registry currently covers GitHub Copilot, Claude Code, Cursor, OpenAI Codex, Devin, Windsurf, Aider, OpenHands, Google Jules, Gemini, Amazon Q, Sourcegraph Cody and Tabnine. Unknown agents are classified as human; adding an agent is a pull request to the registry, not a model update.

**Human edits inside an agent unit.** If a human commits into a branch that carries an agent signal, the unit remains attributed to the agent and `humanTouched` is set to `true`. It is displayed as "Human edited" on the change page.

**Confidence.** High confidence means an identity-level signal (trailer, author identity, signature). Medium confidence means a weaker signal (branch prefix or label) or absence of any signal. Confidence is always shown next to the attribution badge.

**Unattributed rate.** For a repository the engine reports `unknownAttributionRate`: the share of units that the rules could not classify (`kind: "unknown"`), rounded to 2 dp. The current rule list always resolves to agent or human because rule 6 defaults to human, so the value is 0 in practice; the field exists so that a future rule can refuse to classify. Because absence of a signal counts as human, the reported agent bill is a **lower bound** on agent-written code.

---

## 3. Line survival, rework and reverts

### 3.1 Line survival S(t)

At horizon *t*, the engine takes the most recent first-parent commit at or before `merge + t days` (it must be a descendant of the merge, otherwise the horizon is `null`) and runs `git blame --line-porcelain -M -C` on each touched file at that snapshot, following the file's renames. Lines whose blame commit belongs to the change's commit set count as surviving; a file deleted by that snapshot contributes zero surviving lines. Renames and copies are followed (`-M -C`).

```
S(t) = lines added by the unit still present and unmodified at t days after merge
       ─────────────────────────────────────────────────────────────────────────
                              lines added by the unit
```

A horizon is `null` until `now ≥ merge time + t days`. It is never 0 or 100 by default.

### 3.2 Rework rate R(t)

```
R(t) = 1 − S(t)
```

The headline "30-day rework" is `R(30d)`: the share of lines the change added that were modified or deleted within 30 days of merging.

### 3.3 Revert rate

A unit is **reverted** when a later first-parent commit within 30 days contains `This reverts commit <sha>` for one of the unit's commits. A unit younger than 30 days has `reverted = null` (not yet known). Revert rate is the share of reverted units among matured units.

### 3.4 Corrective maintenance

First-parent commits within 30 days of the merge that touch the same files as the unit are classified by conventional-commit prefix (`fix`, `refactor`, `revert`, other/chore). Reported as counts and as fix commits per 1,000 added lines. Corrective activity is context, not part of the bill.

---

## 4. Code hygiene findings

Deterministic pattern rules run over the lines a change **added**. Test files are excluded. Each finding stores rule id, file, line, weight and a short excerpt.

| Rule | Pattern | Weight |
| --- | --- | --- |
| `hardcoded-secret` | credential / key patterns | 5 |
| `debugger` | `debugger` statement (JS/TS) | 3 |
| `empty-catch` | `catch (...) { }` with an empty body | 3 |
| `bare-except` | `except:` with no exception type (Python) | 3 |
| `eval` | dynamic `eval(` | 3 |
| `ts-ignore` | `@ts-ignore`, `@ts-nocheck` | 2 |
| `console-log` | `console.log(`, `console.debug(` | 1 |
| `todo` | `TODO`, `FIXME`, `HACK`, `XXX` | 1 |
| `explicit-any` | `: any`, `as any`, `<any>` (TS) | 1 |

```
findingsPerKloc = Σ weight of findings introduced × 1000 / lines added
```

The engine also records whether a finding is still present at the 90-day snapshot (`stillOpenAt90d`) and a persistence rate once that horizon matures.

---

## 5. Structure

### 5.1 Cyclomatic complexity

For each touched source file, complexity is `1 + decision points` (`if`, `elif`, `for`, `while`, `case`, `catch`, `&&`, `||`, ternary). The engine sums complexity over touched files at the parent commit and at the merge commit.

```
complexityDeltaPerKloc = (complexityAfter − complexityBefore) × 1000 / lines added
complexityPerKloc      = complexityAfter × 1000 / total LOC of touched files after
```

### 5.2 Duplication

Token-shingle duplication: 25-token windows that occur at two or more distinct locations within the touched files. Reported as the duplicate token percentage before and after the change, and their difference (`duplicationDeltaPct`, in percentage points).

---

## 6. Maintenance Risk Score (MRS)

MRS is a 0–100 score summarising how risky a change turned out to be. Higher is riskier. It is computed per change from four components, each already on a 0–100 scale through a linear anchor.

```
anchor(x, max) = clamp(x / max × 100, 0, 100)
```

| Component | Formula | Weight |
| --- | --- | --- |
| Stability | `min(100, 0.7 × anchor(reworkRate30d, 0.50) + 0.3 × (100 if reverted else 0))` | 40% |
| Correctness | `anchor(weightedFindingsPerKloc, 20)`; once 90-day findings persistence exists: `0.6 × anchor(weightedFindingsPerKloc, 20) + 0.4 × clamp(persistenceRate × 100, 0, 100)` | 25% |
| Structure | `mean` of the non-null parts of `anchor(max(0, duplicationDeltaPct), 10)` and `anchor(max(0, complexityDeltaPerKloc), 20)`; `null` if neither part exists | 20% |
| Review load | `0.5 × anchor(addedLines, 1000) + 0.25 × anchor(commits, 20) + 0.25 × anchor(timeToMergeHours, 168)`; if time-to-merge is missing the first two terms are renormalised to weights 2/3 and 1/3 | 15% |

Anchors: 30-day rework of 50% scores 100 on stability; 20 weighted findings per 1,000 lines scores 100 on correctness; +10 percentage points of duplication or +20 complexity per 1,000 lines scores 100 on structure; a 1,000-line change, 20 commits, or 168 hours to merge each score 100 on their review sub-term.

**Maturing.** MRS is `null` until 30-day survival exists, because stability is 40% of the score and cannot be estimated. The UI shows "Maturing" instead of a number.

**Renormalisation.** Structure and review load handle their own missing parts as described above. If a whole component is `null` (structure is the only one that can be, for example on binary-only changes), the remaining weights are rescaled to sum to 1 for that unit and the effective weights are displayed next to the component bars. Components and the final MRS are rounded to 1 decimal place; the MRS is computed from unrounded components.

**Bands.** 0–34 low, 35–54 moderate, 55–74 high, 75–100 critical.

### Worked example

Change `a790596` (storefront-web, GitHub Copilot, 92 added lines, 2 commits, 24 h to merge, reverted, 30-day rework 88.0%, 21.7 weighted findings per 1,000 lines, +100 structure):

- Stability = 0.7 × anchor(0.88, 0.50) + 0.3 × 100 = 70 + 30 = **100.0** → 40.0 pts
- Correctness = anchor(21.7, 20) = **100.0** → 25.0 pts
- Structure = **100.0** → 20.0 pts
- Review = 0.5 × 9.2 + 0.25 × 10 + 0.25 × 14.3 = 4.6 + 2.5 + 3.6 = **10.7** → 1.6 pts
- **MRS = 86.6 (critical)**

---

## 7. Maintenance bill

A change's bill is **one-time labour already spent** reworking or reverting that change. It is not a monthly rate.

```
reworkLines  = addedLines × R(30d)          (unrounded; displayed rounded)
revertLines  = addedLines if reverted within 30 days, else 0
billedLines  = reworkLines + revertLines
changeBill   = billedLines × minutesPerLine ÷ 60 × hourlyRate      (mid, rounded to 2 dp)
range        = [0.75 × mid, 1.5 × mid]      (each rounded to 2 dp)
engineerDays = billedLines × minutesPerLine ÷ 60 ÷ 8
```

Defaults: `hourlyRate = 85 USD`, `minutesPerLine = 4`. Both are assumptions the user can change (`--rate`, `--minutes`, or the assumptions simulator on `/dashboard/settings`); changing them re-prices the same measured lines and never changes survival, reverts or MRS.

A change is included in the bill only once its 30-day horizon has matured. `bill` is `null` on maturing changes.

### From per-change bills to a monthly figure

```
repo.windowMonths  = max(1, round1(min(months, spanDays / 30.44)))
                     spanDays = max(1, min(now, latestMerge + 30 days) − earliestMerge)
repo monthly bill  = Σ changeBill.mid over matured changes ÷ windowMonths   (mid, rounded to 2 dp)
                     low = 0.75 × monthly, high = 1.5 × monthly, each rounded to 2 dp
workspace monthly  = Σ repo monthly bill.mid                               (the repository cards add up)
window total       = Σ changeBill.mid over every matured change in the workspace
```

Nothing is doubly amortised: a cohort bar chart shows cohort totals, a change page shows the one-time change bill, a repository page shows its window total divided by its own window length, and the workspace bill is the sum of the repository bills. The same rule is used for each agent row on the leaderboard (that agent's matured changes, divided by the window of the repository they belong to).

In the demo workspace the three repository windows are 11.3, 11.3 and 11.4 months. The effective workspace window shown by the assumptions simulator is `window total ÷ monthly bill` = $4,187.52 ÷ $369.71 = 11.33 months.

### Worked example

Change `a790596`: 92 added lines × 88.0% = 81.0 rework lines; reverted, so + 92 = 173.0 billed lines; 173.0 × 4 ÷ 60 × $85 = **$979.9 → $980 one-time**; range $735–$1,470. The engine multiplies the unrounded rework rate by added lines, so the mid figure can differ from the rounded derivation by a few cents; the change page labels the derived figure with "≈" for that reason.

Repository `storefront-web`: 45 matured changes with per-change mids summing to $1,716.87; ÷ 11.3 months = **$151.94/month** (range $113.95–$227.90). Across the workspace: $4,187.52 ÷ $369.71 → **$369.71/month → $370/month** (range $277.28–$554.56), and $4,187.52 → **$4,188 total labour over the windows**. Agent-attributed changes account for $4,096.87 of the raw total (97.8%, shown as 98%); scaled by the same factor ($369.71 ÷ $4,187.52 = 0.08829) that is **$361.71 → $362/month** of the $370.

---

## 8. Aggregation

| Aggregate | Rule |
| --- | --- |
| Pooled survival at horizon *t* | `Σ (S_i(t) × added_i) / Σ added_i` over units whose horizon is non-null — pooled lines, not the mean of ratios |
| Pooled rework | `1 − pooled survival` |
| Revert rate | reverted matured units / matured units |
| Agent vs human | the same formulas restricted to units attributed to `agent` or `human` |
| Repo MRS | line-weighted mean of unit MRS over matured units |
| Findings per KLOC | Σ weighted findings × 1000 / Σ lines added |
| Duplication density | token-weighted mean of per-unit after-change duplication |
| Change bill | one-time labour for that change (section 7) |
| Repository monthly bill | Σ per-change mid bills of matured changes ÷ `windowMonths`, 2 dp; low/high are 0.75×/1.5× of the monthly mid |
| Workspace monthly bill | Σ repository monthly bills |
| Workspace window total | Σ per-change mid bills over all matured changes (not monthly) |
| Human baseline | the same bill and MRS formulas over human-attributed units |
| Agent leaderboard bill | Σ per-change mid bills of that agent's matured changes ÷ the window of the repository they belong to |
| Monthly cohort series | changes grouped by merge month; each bar is the cohort's total per-change mid bill (not amortised) |
| Engineer-days per month | Σ billed lines ÷ windowMonths × minutes ÷ 60 ÷ 8 |
| Effective workspace window | window total ÷ workspace monthly bill (11.33 months in the demo; repository windows are 11.3–11.4) |

---

## 9. Determinism and limits

- The engine has no randomness, no clock dependence beyond the supplied `now`, and no network access. The same repository state, configuration and `now` produce the same report byte for byte.
- **Attribution is a lower bound.** Agents that leave no trailer, identity, signature, branch prefix or label are counted as human. The unattributed rate and every rule that fired are displayed so the signal quality is visible.
- **Blame keeps unchanged lines.** Editing a function does not re-attribute the lines that stayed identical; only lines actually modified or removed count as rework.
- **First-parent only.** Feature-branch commits are counted inside the merge unit, not as separate changes; merge commits created by an integrator do not mark a change as human-touched.
- **History is required.** Reverts and survival need commits after the merge. Shallow clones cannot be analysed reliably.
- **The bill is an estimate** built on two stated assumptions and is presented with a range. MRS is a ranking and triage tool, not a verdict on an engineer or an agent.
