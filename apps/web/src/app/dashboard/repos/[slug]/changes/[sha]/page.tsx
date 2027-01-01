import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight, AlertTriangle, CheckCircle2, Info, GitCommitHorizontal, FileCode2, Clock, User, Bot } from 'lucide-react';
import { AttributionBadge, MrsBadge, RevertedPill, MergeStylePill, ConfidencePill } from '@/components/Badges';
import { InfoTip } from '@/components/InfoTip';
import { getRepo, methodology } from '@/lib/data';
import { bandLabel, bandText, confidenceLabel, money, num, pct, riskBand, shortDate, horizonDays } from '@/lib/format';
import type { HorizonKey } from '@mergebill/engine';

const HORIZONS: HorizonKey[] = ['7d', '30d', '90d', '180d', '365d'];

export async function generateMetadata({ params }: { params: Promise<{ slug: string; sha: string }> }) {
  const { slug, sha } = await params;
  const repo = getRepo(slug);
  const unit = repo?.units.find((u) => u.sha === sha || u.sha.startsWith(sha));
  return { title: unit ? `${unit.title || unit.sha.slice(0, 7)} · ${repo?.repo.name}` : 'Change' };
}

export default async function ChangePage({ params }: { params: Promise<{ slug: string; sha: string }> }) {
  const { slug, sha } = await params;
  const repo = getRepo(slug);
  if (!repo) notFound();
  const unit = repo.units.find((u) => u.sha === sha || u.sha.startsWith(sha));
  if (!unit) notFound();

  const a = unit.attribution;
  const isAgent = a.kind === 'agent';
  const band = riskBand(unit.mrs);
  const comps = unit.mrsComponents;
  const weights = methodology.mrsWeights;
  const compRows = comps
    ? [
        { key: 'stability', label: 'Stability', weight: weights.stability, value: comps.stability, hint: '0.7 × anchor(30-day rework, 50%) + 0.3 × (100 if reverted within 30 days)' },
        { key: 'correctness', label: 'Correctness', weight: weights.correctness, value: comps.correctness, hint: 'anchor(weighted findings per KLOC, 20), blended 60/40 with 90-day finding persistence when available' },
        { key: 'structure', label: 'Structure', weight: weights.structure, value: comps.structure, hint: 'Mean of anchor(duplication delta %, 10) and anchor(complexity delta per KLOC, 20)' },
        { key: 'review', label: 'Review load', weight: weights.review, value: comps.review, hint: '0.5 × anchor(lines added, 1000) + 0.25 × anchor(commits, 20) + 0.25 × anchor(hours to merge, 168)' },
      ]
    : [];
  const presentWeight = compRows.reduce((acc, c) => acc + (c.value === null ? 0 : c.weight), 0);
  const effectiveWeight = (w: number, v: number | null) => (v === null || presentWeight === 0 ? 0 : w / presentWeight);

  const reworkLine = unit.reworkLines30d ?? 0;
  const revertLine = unit.reverted ? unit.size.added : 0;
  const billedLines = reworkLine + revertLine;
  const minutes = repo.config.minutesPerLine;
  const rate = repo.config.hourlyRate;
  const derivedMid = (billedLines * minutes * rate) / 60;

  const humanTouchedText = a.humanTouched
    ? 'A human made follow-up edits to these files inside the same change; the change stays attributed to the agent, and this flag records the mix.'
    : 'No human edits were detected inside this change.';

  return (
    <div className="space-y-6">
      <div>
        <nav className="mb-3 flex flex-wrap items-center gap-1.5 text-xs text-muted" aria-label="Breadcrumb">
          <Link href="/dashboard/repos" className="hover:text-ink">
            Repositories
          </Link>
          <ChevronRight className="h-3 w-3" />
          <Link href={`/dashboard/repos/${slug}`} className="hover:text-ink">
            {repo.repo.name}
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="font-mono text-ink-2">{unit.sha.slice(0, 7)}</span>
        </nav>

        <div className="flex flex-wrap items-center gap-2">
          <AttributionBadge unit={unit} size="sm" />
          {unit.prNumber ? (
            <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-2">PR #{unit.prNumber}</span>
          ) : null}
          <MergeStylePill style={unit.mergeStyle} />
          <RevertedPill revertedAt={unit.revertedAt} />
          {!isAgent && a.kind === 'human' && unit.testsTouched ? (
            <span className="rounded-full border border-good/20 bg-good-soft px-2 py-0.5 text-[11px] font-medium text-good">Touched tests</span>
          ) : null}
        </div>

        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-ink sm:text-[28px] sm:leading-9">{unit.title || `Change ${unit.sha.slice(0, 7)}`}</h1>

        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            {isAgent ? <Bot className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
            {unit.authorName} <span className="font-mono">&lt;{unit.authorEmail}&gt;</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" /> Merged {shortDate(unit.mergedAt)} · {unit.ageDays} days ago
          </span>
          <span className="inline-flex items-center gap-1.5">
            <GitCommitHorizontal className="h-3.5 w-3.5" /> {unit.commits} commit{unit.commits === 1 ? '' : 's'}
            {unit.timeToMergeHours !== null ? ` · ${num(unit.timeToMergeHours, 1)}h to merge` : ''}
          </span>
          <span className="font-mono">{unit.sha.slice(0, 12)}</span>
          {unit.agentBranch ? <span className="font-mono">{unit.agentBranch}</span> : null}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: evidence & detail */}
        <div className="space-y-6 lg:col-span-2">
          {/* Attribution */}
          <section className="card p-5" aria-labelledby="attribution">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="attribution" className="text-[15px] font-semibold tracking-tight text-ink">
                  Attribution
                </h2>
                <p className="mt-0.5 text-xs text-muted">Why this change was classified as {isAgent ? `written by ${a.agentLabel ?? 'an AI agent'}` : a.kind === 'human' ? 'human-written' : 'unattributed'}.</p>
              </div>
              <div className="flex items-center gap-2">
                <ConfidencePill confidence={a.confidence} evidence={a.evidence.map((e) => e.detail)} />
              </div>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-4 rounded-lg border border-line bg-surface-2/60 p-4 text-sm sm:grid-cols-4">
              <div>
                <dt className="kicker">Class</dt>
                <dd className="mt-1 font-medium capitalize text-ink">{isAgent ? 'AI agent' : a.kind}</dd>
              </div>
              <div>
                <dt className="kicker">Agent</dt>
                <dd className="mt-1 font-medium text-ink">{isAgent ? a.agentLabel ?? 'Unknown agent' : '—'}</dd>
              </div>
              <div>
                <dt className="kicker">Confidence</dt>
                <dd className="mt-1 font-medium text-ink">{confidenceLabel(a.confidence)}</dd>
              </div>
              <div>
                <dt className="kicker">Human touched</dt>
                <dd className="mt-1 font-medium text-ink">{a.humanTouched ? 'Yes' : 'No'}</dd>
              </div>
            </dl>

            <h3 className="mt-5 text-xs font-semibold uppercase tracking-wider text-muted">Rules that fired</h3>
            {a.evidence.length ? (
              <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
                {a.evidence.map((e, i) => (
                  <li key={`${e.rule}-${i}`} className="flex flex-wrap items-start justify-between gap-2 px-3.5 py-2.5 text-sm">
                    <div className="min-w-0">
                      <div className="font-mono text-xs text-accent">{e.rule}</div>
                      <div className="mt-0.5 break-words text-ink-2">{e.detail}</div>
                    </div>
                    <span className="mt-0.5 rounded-full border border-line bg-surface-2 px-2 py-0.5 text-[11px] font-medium capitalize text-muted">{e.confidence}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 rounded-lg border border-line bg-surface-2/60 px-3.5 py-2.5 text-sm text-muted">
                {a.kind === 'human'
                  ? 'No agent signal was found in the commit trailers, author identity, message signatures, branch name, or labels. Absence-based classification to human, recorded at medium confidence.'
                  : 'No rules fired.'}
              </p>
            )}

            <p className="mt-4 flex gap-2 text-xs leading-relaxed text-muted">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                {humanTouchedText} Attribution never uses machine-learning or an LLM; it applies an ordered list of deterministic rules and records every rule that fired. Signals are inspected in order: commit trailer, bot identity, generator signature, merged-branch prefix, and provider label.
              </span>
            </p>
          </section>

          {/* Survival & rework */}
          <section className="card overflow-hidden" aria-labelledby="survival">
            <div className="px-5 pb-3 pt-5">
              <h2 id="survival" className="text-[15px] font-semibold tracking-tight text-ink">Line survival and rework</h2>
              <p className="mt-0.5 text-xs text-muted">
                At each horizon after merge, the first-parent snapshot is blamed (git blame -M -C) and lines still owned by this change&apos;s commits are counted as surviving.
              </p>
            </div>
            <div className="overflow-x-auto border-t border-line">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="bg-surface-2 text-left">
                    <th className="px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Horizon after merge</th>
                    <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Survival</th>
                    <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Rework</th>
                    <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Lines still present</th>
                    <th className="px-5 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Lines reworked</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {HORIZONS.map((h) => {
                    const s = unit.survival[h];
                    const r = unit.rework[h];
                    const matured = s !== null;
                    return (
                      <tr key={h} className={!matured ? 'text-muted' : undefined}>
                        <td className="px-5 py-2.5 font-medium text-ink-2">
                          {horizonDays(h)}
                          {h === '30d' && <span className="ml-2 rounded border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] font-medium text-muted">bill basis</span>}
                        </td>
                        <td className="tnum px-3 py-2.5 text-right">{matured ? pct(s) : `Not matured (${unit.ageDays}d old)`}</td>
                        <td className="tnum px-3 py-2.5 text-right">{matured ? pct(r) : '—'}</td>
                        <td className="tnum px-3 py-2.5 text-right">{matured ? Math.round((s as number) * unit.size.added) : '—'}</td>
                        <td className="tnum px-3 py-2.5 text-right">{matured ? Math.round((r as number) * unit.size.added) : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="border-t border-line px-5 py-3 text-[11px] leading-relaxed text-muted">
              Lines count as surviving only while git blame still attributes them to this change&apos;s commits; refactoring, rewriting, or deleting them counts as rework. A horizon is shown only after it has fully elapsed for this change, so a 28-day-old change shows 7-day survival and nothing further.
            </p>
          </section>

          {/* Hygiene findings */}
          <section className="card overflow-hidden" aria-labelledby="findings">
            <div className="flex flex-wrap items-start justify-between gap-2 px-5 pb-3 pt-5">
              <div>
                <h2 id="findings" className="text-[15px] font-semibold tracking-tight text-ink">Hygiene findings introduced</h2>
                <p className="mt-0.5 text-xs text-muted">Deterministic pattern rules run over the lines this change added. Test files are excluded.</p>
              </div>
              <div className="text-right text-xs text-muted">
                <div className="tnum font-semibold text-ink">{unit.hygiene.weightedFindings} weighted points</div>
                <div className="tnum">{unit.hygiene.findingsIntroduced} raw findings · {num(unit.hygiene.perThousandLines, 1)} per KLOC added</div>
              </div>
            </div>
            {unit.hygiene.findings.length ? (
              <div className="overflow-x-auto border-t border-line">
                <table className="w-full min-w-[680px] text-sm">
                  <thead>
                    <tr className="bg-surface-2 text-left">
                      <th className="px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Rule</th>
                      <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Location</th>
                      <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Excerpt</th>
                      <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Weight</th>
                      <th className="px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Why it matters</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {unit.hygiene.findings.map((f, i) => (
                      <tr key={`${f.ruleId}-${f.file}-${f.line}-${i}`} className="align-top hover:bg-surface-2/60">
                        <td className="whitespace-nowrap px-5 py-2.5 font-mono text-xs text-ink">{f.ruleId}</td>
                        <td className="max-w-[200px] px-3 py-2.5 font-mono text-[11px] text-muted">
                          <span className="block truncate" title={f.file}>{f.file}</span>
                          <span>:{f.line}</span>
                        </td>
                        <td className="max-w-[240px] px-3 py-2.5 font-mono text-[11px] text-ink-2">
                          <span className="block truncate" title={f.excerpt}>{f.excerpt || '—'}</span>
                        </td>
                        <td className="tnum px-3 py-2.5 text-right text-ink-2">{f.weight}</td>
                        <td className="max-w-[220px] px-5 py-2.5 text-xs leading-relaxed text-muted">{f.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="flex items-center gap-2 border-t border-line px-5 py-5 text-sm text-muted">
                <CheckCircle2 className="h-4 w-4 text-good" /> No pattern findings were introduced by this change.
              </div>
            )}
            <p className="border-t border-line px-5 py-3 text-[11px] leading-relaxed text-muted">
              90-day persistence: {unit.hygiene.persistenceRate === null ? 'not matured yet for this change.' : `${pct(unit.hygiene.persistenceRate)} of the findings introduced were still open at the 90-day snapshot (${unit.hygiene.stillOpenAt90d ?? 0} of ${unit.hygiene.findingsIntroduced}).`} Weights: secret patterns 5; debugger, empty catch, bare except 3; @ts-ignore 2; everything else 1.
            </p>
          </section>

          {/* Files */}
          <section className="card overflow-hidden" aria-labelledby="files">
            <div className="px-5 pb-3 pt-5">
              <h2 id="files" className="text-[15px] font-semibold tracking-tight text-ink">Files changed</h2>
              <p className="mt-0.5 text-xs text-muted">
                {unit.size.filesChanged} file{unit.size.filesChanged === 1 ? '' : 's'} · +{unit.size.added} −{unit.size.deleted} lines
              </p>
            </div>
            <div className="overflow-x-auto border-t border-line">
              <table className="w-full min-w-[480px] text-sm">
                <thead>
                  <tr className="bg-surface-2 text-left">
                    <th className="px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Path</th>
                    <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Language</th>
                    <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Added</th>
                    <th className="px-5 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Deleted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {unit.files.map((f) => (
                    <tr key={f.path}>
                      <td className="px-5 py-2.5 font-mono text-xs text-ink-2">
                        <span className="inline-flex items-center gap-1.5">
                          <FileCode2 className="h-3.5 w-3.5 text-muted" /> {f.path}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-muted">{f.language}</td>
                      <td className="tnum px-3 py-2.5 text-right text-good">+{f.added}</td>
                      <td className="tnum px-5 py-2.5 text-right text-bad">−{f.deleted}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Complexity & duplication */}
          <section className="card p-5" aria-labelledby="structure">
            <h2 id="structure" className="text-[15px] font-semibold tracking-tight text-ink">Complexity and duplication delta</h2>
            <p className="mt-0.5 text-xs text-muted">Measured on the touched source files at the parent commit and at the merge commit.</p>
            <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-lg border border-line bg-surface-2/60 p-3.5">
                <dt className="kicker">Complexity before</dt>
                <dd className="tnum mt-1 text-lg font-semibold text-ink">{unit.complexity.before}</dd>
              </div>
              <div className="rounded-lg border border-line bg-surface-2/60 p-3.5">
                <dt className="kicker">Complexity after</dt>
                <dd className="tnum mt-1 text-lg font-semibold text-ink">{unit.complexity.after}</dd>
              </div>
              <div className="rounded-lg border border-line bg-surface-2/60 p-3.5">
                <dt className="kicker">Complexity delta</dt>
                <dd className={`tnum mt-1 text-lg font-semibold ${unit.complexity.delta > 0 ? 'text-bad' : unit.complexity.delta < 0 ? 'text-good' : 'text-ink'}`}>
                  {unit.complexity.delta > 0 ? '+' : ''}{unit.complexity.delta}
                </dd>
              </div>
              <div className="rounded-lg border border-line bg-surface-2/60 p-3.5">
                <dt className="kicker">Per KLOC after</dt>
                <dd className="tnum mt-1 text-lg font-semibold text-ink">{num(unit.complexity.perKlocAfter, 1)}</dd>
              </div>
            </dl>
            <dl className="mt-4 grid grid-cols-3 gap-4">
              <div>
                <dt className="kicker">Duplication before</dt>
                <dd className="tnum mt-1 text-sm font-semibold text-ink">{pct(unit.duplication.beforePct, 1)}</dd>
              </div>
              <div>
                <dt className="kicker">Duplication after</dt>
                <dd className="tnum mt-1 text-sm font-semibold text-ink">{pct(unit.duplication.afterPct, 1)}</dd>
              </div>
              <div>
                <dt className="kicker">Delta</dt>
                <dd className={`tnum mt-1 text-sm font-semibold ${(unit.duplication.deltaPct ?? 0) > 0 ? 'text-bad' : (unit.duplication.deltaPct ?? 0) < 0 ? 'text-good' : 'text-ink'}`}>
                  {unit.duplication.deltaPct === null ? '—' : `${unit.duplication.deltaPct > 0 ? '+' : ''}${unit.duplication.deltaPct.toFixed(1)} pp`}
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-[11px] leading-relaxed text-muted">
              Cyclomatic complexity = 1 + decision points (if, elif, for, while, case, catch, &amp;&amp;, ||, ternary). Duplication is measured with 25-token shingles appearing at two or more distinct locations across the touched files.
            </p>
          </section>
        </div>

        {/* Right: bill + score */}
        <div className="space-y-6">
          <section className="card p-5" aria-labelledby="bill">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 id="bill" className="text-[15px] font-semibold tracking-tight text-ink">Maintenance bill</h2>
                <p className="mt-0.5 text-xs text-muted">Labor already spent reworking or reverting this change.</p>
              </div>
              <InfoTip label="How the bill is calculated" align="right">
                Bill = (lines reworked within 30 days + all added lines if the change was reverted within 30 days) × minutes per line ÷ 60 × hourly rate. The low and high estimates scale the mid figure by 0.75× and 1.5× to bracket uncertainty in minutes per line.
              </InfoTip>
            </div>

            <div className="mt-4">
              <div className="tnum text-[32px] font-semibold leading-none tracking-tight text-ink">{money(unit.bill?.mid ?? null)}</div>
              <div className="mt-1.5 text-xs text-muted">one-time labour cost of this change {unit.bill ? `· range ${money(unit.bill.low)} – ${money(unit.bill.high)}` : ''}</div>
            </div>

            {unit.bill ? (
              <>
                <div className="mt-4 space-y-2 rounded-lg border border-line bg-surface-2/60 p-3.5 font-mono text-[11.5px] leading-relaxed text-ink-2">
                  <div className="flex justify-between gap-3">
                    <span className="text-muted">added lines</span>
                    <span className="tnum">{unit.size.added}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-muted">× 30-day rework rate</span>
                    <span className="tnum">{pct(unit.rework['30d'])}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-muted">= reworked lines</span>
                    <span className="tnum">{num(reworkLine, 1)}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-muted">+ reverted lines</span>
                    <span className="tnum">{revertLine}</span>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-line pt-2">
                    <span className="text-muted">billed lines</span>
                    <span className="tnum font-semibold text-ink">{num(billedLines, 1)}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-muted">× {minutes} min ÷ 60 × ${rate}/h</span>
                    <span className="tnum font-semibold text-ink">≈ {money(derivedMid)}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-muted">low / mid / high</span>
                    <span className="tnum">{money(unit.bill.low)} / {money(unit.bill.mid)} / {money(unit.bill.high)}</span>
                  </div>
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-muted">
                  Rework lines come from blame at the 30-day snapshot; the engine multiplies the unrounded rework rate by added lines, so the mid figure can differ from the rounded derivation by a few cents.
                </p>
              </>
            ) : (
              <p className="mt-4 rounded-lg border border-line bg-surface-2/60 p-3.5 text-xs leading-relaxed text-muted">
                This change is {unit.ageDays} days old. The bill is only calculated once the 30-day survival snapshot has matured, so no dollar figure is shown rather than a guess.
              </p>
            )}
          </section>

          <section className="card p-5" aria-labelledby="mrs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 id="mrs" className="text-[15px] font-semibold tracking-tight text-ink">Maintenance Risk Score</h2>
                <p className="mt-0.5 text-xs text-muted">0–100, higher is riskier. Fixed weights, fixed anchors.</p>
              </div>
              <MrsBadge value={unit.mrs} />
            </div>

            {unit.mrs !== null && comps ? (
              <>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className={`tnum text-[32px] font-semibold leading-none tracking-tight ${bandText[band]}`}>{num(unit.mrs, 1)}</span>
                  <span className="text-xs text-muted">/ 100 · {bandLabel(band)} risk</span>
                </div>
                <div className="mt-4 space-y-3.5">
                  {compRows.map((c) => {
                    const ew = effectiveWeight(c.weight, c.value);
                    return (
                      <div key={c.key}>
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 font-medium text-ink">
                            {c.label}
                            <InfoTip label={`How ${c.label} is scored`} align="right">
                              {c.hint}. Weight {Math.round(c.weight * 100)}% of the score (weights renormalize when a component is missing).
                            </InfoTip>
                          </span>
                          <span className="tnum text-muted">
                            {c.value === null ? 'n/a' : `${c.value.toFixed(1)}`} · {Math.round(c.weight * 100)}%
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${c.value === null ? 0 : Math.max(2, Math.min(100, c.value))}%`,
                              background: c.value === null ? 'var(--line)' : c.value >= 55 ? 'var(--bad)' : c.value >= 35 ? 'var(--warn)' : 'var(--accent)',
                            }}
                          />
                        </div>
                        <div className="tnum mt-1 text-right text-[10.5px] text-muted">
                          {c.value === null ? 'not available' : `contributes ${(c.value * ew).toFixed(1)} pts`}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="tnum mt-4 flex items-center justify-between border-t border-line pt-3 text-xs">
                  <span className="text-muted">Weighted total</span>
                  <span className="font-semibold text-ink">{num(unit.mrs, 1)}</span>
                </div>
                <div className="mt-4 flex gap-2 text-[11px] leading-relaxed text-muted">
                  {band === 'low' ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-good" /> : <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn" />}
                  <span>
                    Bands: 0–34 low, 35–54 moderate, 55–74 high, 75–100 critical. Example anchors: 30-day rework of 50% scores 100 on stability; 20 weighted findings per KLOC scores 100 on correctness; 10 percentage points of added duplication scores 100 on structure.
                  </span>
                </div>
              </>
            ) : (
              <div className="mt-4 flex gap-2 rounded-lg border border-line bg-surface-2/60 p-3.5 text-xs leading-relaxed text-muted">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  No score yet: this change is {unit.ageDays} days old and its 30-day line survival has not been observed. MRS is intentionally left empty until then rather than estimated.
                </span>
              </div>
            )}
          </section>

          <section className="card p-5" aria-labelledby="corrective">
            <h2 id="corrective" className="text-[15px] font-semibold tracking-tight text-ink">Corrective maintenance · 30 days</h2>
            <p className="mt-0.5 text-xs text-muted">Later first-parent commits touching the same files, classified by their conventional-commit prefix.</p>
            {unit.ageDays >= 30 ? (
              <>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-line bg-surface-2/60 p-3">
                    <div className="kicker">Follow-up commits</div>
                    <div className="tnum mt-1 text-lg font-semibold text-ink">{unit.corrective.commits30d}</div>
                  </div>
                  <div className="rounded-lg border border-line bg-surface-2/60 p-3">
                    <div className="kicker">Fix commits / KLOC</div>
                    <div className="tnum mt-1 text-lg font-semibold text-ink">{num(unit.corrective.fixPerThousandLines, 1)}</div>
                  </div>
                </div>
                <dl className="mt-3 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-muted">fix:</dt>
                    <dd className="tnum font-medium text-ink-2">{unit.corrective.fixCommits}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted">refactor:</dt>
                    <dd className="tnum font-medium text-ink-2">{unit.corrective.refactorCommits}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted">revert:</dt>
                    <dd className="tnum font-medium text-ink-2">{unit.corrective.revertCommits}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted">other / chore:</dt>
                    <dd className="tnum font-medium text-ink-2">{unit.corrective.otherCommits}</dd>
                  </div>
                </dl>
              </>
            ) : (
              <p className="mt-4 text-xs leading-relaxed text-muted">The 30-day corrective window has not elapsed for this change yet.</p>
            )}
          </section>

          <section className="card p-5">
            <h2 className="text-[15px] font-semibold tracking-tight text-ink">Risk-relevant facts</h2>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Tests touched in change</dt>
                <dd className="font-medium text-ink-2">{unit.testsTouched ? 'Yes' : 'No'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Human edits inside change</dt>
                <dd className="font-medium text-ink-2">{a.humanTouched ? 'Yes' : 'No'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Reverted within 30 days</dt>
                <dd className="font-medium text-ink-2">{unit.reverted === null ? 'Not matured' : unit.reverted ? `Yes, ${shortDate(unit.revertedAt)}` : 'No'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Findings still open at 90 days</dt>
                <dd className="font-medium text-ink-2">{unit.hygiene.stillOpenAt90d === null ? 'Not matured' : `${unit.hygiene.stillOpenAt90d} of ${unit.hygiene.findingsIntroduced}`}</dd>
              </div>
              {unit.revertSha ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Reverting commit</dt>
                  <dd className="font-mono text-ink-2">{unit.revertSha.slice(0, 10)}</dd>
                </div>
              ) : null}
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
