import Link from 'next/link';
import { ShieldCheck, Ban, Sigma } from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import { demo, methodology, ORG_WINDOW_MONTHS } from '@/lib/data';
import { pct, num } from '@/lib/format';

export const metadata = { title: 'Methodology' };

const METRIC_LABELS: Record<string, string> = {
  lineSurvival: 'Line survival S(t)',
  reworkRate: 'Rework rate R(t)',
  revertRate: 'Revert rate',
  correctiveMaintenance: 'Corrective maintenance',
  complexity: 'Cyclomatic complexity',
  duplication: 'Token-shingle duplication',
  hygiene: 'Hygiene findings',
  mrs: 'Maintenance Risk Score (MRS)',
  maintenanceBill: 'Maintenance bill',
  attribution: 'Attribution',
  cohorts: 'Cohorts and windows',
};

export default function MethodologyPage() {
  const m = methodology;
  const metricEntries = Object.entries(m.metrics);
  const anchorLabels: Record<string, string> = {
    reworkRate30d: '30-day rework rate that scores 100 on stability',
    findingsPerKloc: 'Weighted findings per KLOC that scores 100 on correctness',
    duplicationDeltaPct: 'Added duplicate-token share (percentage points) that scores 100 on structure',
    complexityDeltaPerKloc: 'Added complexity per KLOC that scores 100 on structure',
    prSizeAdded: 'Lines added that scores 100 on review load (50% of the component)',
    commitsPerPr: 'Commits per change that scores 100 on review load (25% of the component)',
    timeToMergeHours: 'Hours to merge that scores 100 on review load (25% of the component)',
    complexityPerKloc: 'Reference complexity density (reported, not scored)',
    duplicationDensityPct: 'Reference duplication density (reported, not scored)',
  };

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="Methodology"
        title="Every number has a formula"
        description="MergeBill is deterministic by design. This page is generated from the same METHODOLOGY object the analysis engine exports with every report, so it can never drift from the numbers on screen."
        actions={
          <Link href="/docs" className="inline-flex h-8 items-center rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink-2 hover:border-line-strong hover:text-ink">
            CLI & API docs
          </Link>
        }
      />

      <section className="card p-5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-good" />
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">What this engine is — and is not</h2>
        </div>
        <div className="mt-3 grid gap-4 text-[13px] leading-relaxed text-ink-2 md:grid-cols-2">
          <div>
            <p className="font-medium text-ink">It is:</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-muted">
              <li>A git-history analyzer: it walks first-parent merges, blame snapshots, and file diffs.</li>
              <li>A set of published formulas with fixed anchors and weights (this page).</li>
              <li>Rule-based classification with the evidence for every decision stored on the record.</li>
              <li>Reproducible: the same repository state yields the same report, byte for byte.</li>
            </ul>
          </div>
          <div>
            <p className="font-medium text-ink">It is not:</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-muted">
              <li>No LLM calls, embeddings, vector search, or generated text anywhere in the pipeline.</li>
              <li>No probabilistic guess about who wrote code — only recorded signals.</li>
              <li>No forecast of future defects. The bill is labor already spent on rework and reverts.</li>
              <li>No source-code storage in the hosted product; analysis runs on the repository and only metrics are kept.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="text-[15px] font-semibold tracking-tight text-ink">Attribution rule order</h2>
        <p className="mt-0.5 text-xs text-muted">Rules are evaluated in order; each matching rule is recorded with a confidence level. A change with any agent signal is attributed to that agent.</p>
        <ol className="mt-4 space-y-2.5">
          {m.attribution.order.map((rule, i) => (
            <li key={i} className="flex gap-3 text-[13px] leading-relaxed text-ink-2">
              <span className="tnum mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[11px] font-semibold text-muted">{i + 1}</span>
              <span>{rule}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 rounded-lg border border-line bg-surface-2/60 p-3 text-xs leading-relaxed text-muted">{m.attribution.note}</p>
      </section>

      <section className="card p-5">
        <h2 className="text-[15px] font-semibold tracking-tight text-ink">Metric definitions</h2>
        <p className="mt-0.5 text-xs text-muted">Rendered verbatim from engine version {m.engineVersion}.</p>
        <dl className="mt-4 divide-y divide-line">
          {metricEntries.map(([key, def]) => (
            <div key={key} className="grid gap-1.5 py-3.5 sm:grid-cols-[220px_1fr] sm:gap-6">
              <dt className="text-sm font-semibold text-ink">{METRIC_LABELS[key] ?? key}</dt>
              <dd className="font-mono text-[12px] leading-relaxed text-ink-2">{def}</dd>
            </div>
          ))}
          {metricEntries.length === 0 ? <p className="py-3 text-sm text-muted">No metric definitions were exported with this dataset.</p> : null}
        </dl>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <div className="flex items-center gap-2">
            <Sigma className="h-4 w-4 text-accent" />
            <h2 className="text-[15px] font-semibold tracking-tight text-ink">MRS weights</h2>
          </div>
          <p className="mt-0.5 text-xs text-muted">Fixed weights. When a component cannot be computed yet (for example 90-day persistence before 90 days), the remaining weights renormalize to sum to 1.</p>
          <table className="mt-4 w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left">
                <th className="py-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Component</th>
                <th className="py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Weight</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {Object.entries(m.mrsWeights).map(([k, v]) => (
                <tr key={k}>
                  <td className="py-2.5 text-ink-2">
                    {k === 'stability' ? 'Stability — 30-day rework and reverts' : k === 'correctness' ? 'Correctness — findings introduced and persistence' : k === 'structure' ? 'Structure — duplication and complexity delta' : 'Review load — size, commits, time to merge'}
                  </td>
                  <td className="tnum py-2.5 text-right font-semibold text-ink">{Math.round(v * 100)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[11px] leading-relaxed text-muted">
            MRS is defined only once the 30-day rework horizon has matured. Bands: 0–34 low, 35–54 moderate, 55–74 high, 75–100 critical. Repository and organization scores are line-weighted means of change scores.
          </p>
        </section>

        <section className="card p-5">
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">Anchors</h2>
          <p className="mt-0.5 text-xs text-muted">Each raw measurement is mapped linearly to 0–100 with anchor(value; max) = clamp(value ÷ max × 100, 0, 100).</p>
          <table className="mt-4 w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left">
                <th className="py-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Anchor</th>
                <th className="py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {Object.entries(m.anchors).map(([k, v]) => (
                <tr key={k}>
                  <td className="py-2.5 text-ink-2">{anchorLabels[k] ?? k}</td>
                  <td className="tnum py-2.5 text-right font-semibold text-ink">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <section className="card p-5">
        <h2 className="text-[15px] font-semibold tracking-tight text-ink">Maintenance bill</h2>
        <div className="mt-3 rounded-lg border border-line bg-surface-2/60 p-4 font-mono text-[12.5px] text-ink">
          {m.bill.formula}
        </div>
        <div className="mt-4 grid gap-4 text-[13px] leading-relaxed text-ink-2 sm:grid-cols-3">
          <div>
            <div className="kicker mb-1">Rework lines</div>
            <p className="text-muted">{m.bill.reworkLineDefinition}.</p>
          </div>
          <div>
            <div className="kicker mb-1">Revert lines</div>
            <p className="text-muted">{m.bill.revertLineDefinition}.</p>
          </div>
          <div>
            <div className="kicker mb-1">Range</div>
            <p className="text-muted">
              Mid is multiplied by {pct(m.bill.range[0], 0)} for the low estimate and {pct(m.bill.range[2], 0)} for the high estimate, bracketing uncertainty in minutes per line.
            </p>
          </div>
        </div>
        <p className="mt-4 text-[13px] leading-relaxed text-ink-2">
          One change&apos;s bill is the labour already spent reworking or reverting that change. The monthly figure for a repository adds the per-change bills of matured changes in its window and divides by the window length in months. The workspace monthly bill is the sum of the repository monthly bills (the workspace window here is {num(ORG_WINDOW_MONTHS, 1)} months); the raw window total is shown in the overview tooltip.
        </p>
        <p className="mt-3 text-[11px] leading-relaxed text-muted">
          Workspace assumptions in this demo: ${demo.org.hourlyRate}/hour loaded engineering cost and {demo.org.minutesPerLine} minutes per reworked line. Both are configurable in the CLI (<span className="font-mono">--rate</span>, <span className="font-mono">--minutes</span>), the API, and the settings simulator.
        </p>
      </section>

      <section className="card p-5">
        <div className="flex items-center gap-2">
          <Ban className="h-4 w-4 text-bad" />
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">Explicit non-goals</h2>
        </div>
        <ul className="mt-3 grid gap-2 text-[13px] leading-relaxed text-muted sm:grid-cols-2">
          <li>• No generated summaries, chat assistant, or natural-language explanations produced by a model.</li>
          <li>• No individual developer performance scoring; reports are by change, agent, and repository.</li>
          <li>• No prediction of defects or delivery dates.</li>
          <li>• No storage of customer source code or diffs in hosted mode — only aggregate metrics and commit metadata.</li>
        </ul>
      </section>
    </div>
  );
}
