import type { RepoReport, UnitMetrics } from '@mergebill/engine';
import { escapeHtml, horizonLabel, int, money, num, pct, riskBand } from './util.js';

function bar(value: number | null, tone: 'agent' | 'human'): string {
  if (value === null) return '<span class="muted">not yet mature</span>';
  const w = Math.max(0, Math.min(100, value * 100));
  return `<span class="bar"><span class="fill ${tone}" style="width:${w.toFixed(1)}%"></span></span><span class="barval">${pct(value)}</span>`;
}

function unitRow(u: UnitMetrics): string {
  const a = u.attribution;
  const who = a.kind === 'agent' ? a.agentLabel ?? 'Agent' : a.kind === 'human' ? 'Human' : 'Unknown';
  const conf = a.confidence;
  const band = riskBand(u.mrs);
  return `<tr>
    <td><span class="short">${escapeHtml(u.sha.slice(0, 8))}</span> ${escapeHtml(u.title.slice(0, 72))}</td>
    <td><span class="pill ${a.kind}">${escapeHtml(who)}</span> <span class="muted conf">${conf}</span></td>
    <td class="r">${int(u.size.added)}</td>
    <td class="r">${pct(u.rework['30d'])}</td>
    <td class="r">${u.reverted ? 'yes' : u.reverted === null ? '—' : 'no'}</td>
    <td class="r"><span class="mrs ${band}">${u.mrs === null ? '—' : num(u.mrs, 0)}</span></td>
    <td class="r">${money(u.bill?.mid)}</td>
  </tr>`;
}

export function renderHtmlReport(report: RepoReport, opts: { generatedBy?: string } = {}): string {
  const s = report.summary;
  const units = [...report.units].sort((a, b) => (b.mrs ?? -1) - (a.mrs ?? -1)).slice(0, 60);
  const ruleCounts = new Map<string, { count: number; weight: number; message: string }>();
  for (const u of report.units) {
    for (const f of u.hygiene.findings) {
      const cur = ruleCounts.get(f.ruleId) ?? { count: 0, weight: 0, message: f.message };
      cur.count += 1;
      cur.weight += f.weight;
      ruleCounts.set(f.ruleId, cur);
    }
  }
  const findingsRows = [...ruleCounts.entries()]
    .sort((a, b) => b[1].weight - a[1].weight)
    .map(
      ([id, v]) =>
        `<tr><td><span class="short">${escapeHtml(id)}</span></td><td>${escapeHtml(v.message)}</td><td class="r">${v.count}</td><td class="r">${v.weight}</td></tr>`,
    )
    .join('');

  const survivalRows = report.survival
    .map(
      (p) => `<tr>
      <td>${horizonLabel(p.horizon)}</td>
      <td>${bar(p.agent, 'agent')}</td>
      <td>${bar(p.human, 'human')}</td>
      <td class="r">${p.agentN}</td>
      <td class="r">${p.humanN}</td>
    </tr>`,
    )
    .join('');

  const agentRows = report.agents
    .map(
      (a) => `<tr>
      <td><span class="pill agent">${escapeHtml(a.label)}</span></td>
      <td class="r">${a.units}</td>
      <td class="r">${int(a.added)}</td>
      <td class="r">${pct(a.reworkRate30d)}</td>
      <td class="r">${pct(a.revertRate)}</td>
      <td class="r">${a.mrs === null ? '—' : num(a.mrs, 0)}</td>
      <td class="r">${money(a.billMid)}</td>
    </tr>`,
    )
    .join('');

  const methodology = report.methodology as unknown as {
    metrics: Record<string, string>;
  };
  const methodRows = Object.entries(methodology.metrics)
    .map(([k, v]) => `<tr><td><span class="short">${escapeHtml(k)}</span></td><td>${escapeHtml(v)}</td></tr>`)
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>MergeBill report — ${escapeHtml(report.repo.name)}</title>
<style>
  :root { --fg:#111318; --muted:#6b7280; --line:#e5e7eb; --bg:#ffffff; --soft:#f6f7f9; --accent:#2547f4; --good:#0e9f6e; --warn:#d97706; --bad:#dc2626; --human:#6b7280; }
  * { box-sizing: border-box; }
  body { margin:0; font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif; color:var(--fg); background:var(--bg); }
  .page { max-width: 1080px; margin: 0 auto; padding: 40px 24px 64px; }
  header { display:flex; justify-content:space-between; align-items:baseline; border-bottom:1px solid var(--line); padding-bottom:16px; margin-bottom:24px; }
  .brand { font-weight:700; letter-spacing:-0.02em; font-size:18px; }
  .brand span { color:var(--accent); }
  h1 { font-size: 26px; margin: 0 0 4px; letter-spacing:-0.02em; }
  h2 { font-size: 15px; margin: 40px 0 12px; text-transform:uppercase; letter-spacing:0.06em; color:var(--muted); }
  .sub { color:var(--muted); }
  .cards { display:grid; grid-template-columns: repeat(4, 1fr); gap:12px; margin:20px 0 8px; }
  .card { border:1px solid var(--line); border-radius:10px; padding:16px; }
  .card .label { color:var(--muted); font-size:12px; }
  .card .value { font-size:26px; font-weight:650; letter-spacing:-0.02em; margin-top:4px; font-variant-numeric: tabular-nums; }
  .card .hint { color:var(--muted); font-size:12px; margin-top:2px; }
  table { width:100%; border-collapse:collapse; font-variant-numeric: tabular-nums; }
  th { text-align:left; font-size:11px; text-transform:uppercase; letter-spacing:0.06em; color:var(--muted); border-bottom:1px solid var(--line); padding:8px 6px; }
  td { padding:8px 6px; border-bottom:1px solid var(--line); vertical-align:top; }
  .r { text-align:right; }
  .muted { color:var(--muted); }
  .short { font: 12px ui-monospace, SFMono-Regular, Menlo, monospace; }
  .pill { display:inline-block; padding:1px 8px; border-radius:999px; font-size:12px; border:1px solid var(--line); }
  .pill.agent { background:#eef2ff; border-color:#c7d2fe; color:#3730a3; }
  .pill.human { background:#f3f4f6; border-color:#e5e7eb; color:#374151; }
  .conf { font-size:11px; }
  .bar { display:inline-block; width:120px; height:8px; background:var(--soft); border-radius:4px; overflow:hidden; vertical-align:middle; }
  .bar .fill { display:block; height:100%; }
  .bar .fill.agent { background:var(--accent); }
  .bar .fill.human { background:var(--human); }
  .barval { margin-left:8px; font-variant-numeric: tabular-nums; }
  .mrs { font-weight:650; }
  .mrs.low { color:var(--good); } .mrs.moderate { color:var(--warn); } .mrs.high, .mrs.critical { color:var(--bad); }
  footer { margin-top:48px; color:var(--muted); font-size:12px; border-top:1px solid var(--line); padding-top:16px; }
  @media (max-width: 760px) { .cards { grid-template-columns: repeat(2, 1fr); } }
  @media print { .page { padding: 0; } }
</style>
</head>
<body>
<div class="page">
  <header>
    <div class="brand">Merge<span>Bill</span></div>
    <div class="sub">Maintenance report · ${escapeHtml(report.generatedAt.slice(0, 10))}</div>
  </header>
  <h1>${escapeHtml(report.repo.name)}</h1>
  <div class="sub">Branch <span class="short">${escapeHtml(report.repo.defaultBranch)}</span> · window ${escapeHtml(report.summary.windowStart?.slice(0, 10) ?? '—')} → ${escapeHtml(report.summary.windowEnd?.slice(0, 10) ?? '—')} · ${int(s.units)} merged changes · engine v${escapeHtml(report.engineVersion)}</div>

  <div class="cards">
    <div class="card"><div class="label">Maintenance bill</div><div class="value">${money(s.bill?.mid)}<span class="sub" style="font-size:13px">/mo</span></div><div class="hint">range ${money(s.bill?.low)} – ${money(s.bill?.high)} · human baseline ${money(s.billHumanBaseline)}</div></div>
    <div class="card"><div class="label">Maintenance Risk Score</div><div class="value">${s.mrs.overall === null ? '—' : num(s.mrs.overall, 0)}</div><div class="hint">agent ${s.mrs.agent === null ? '—' : num(s.mrs.agent, 0)} · human ${s.mrs.human === null ? '—' : num(s.mrs.human, 0)}</div></div>
    <div class="card"><div class="label">30-day rework</div><div class="value">${pct(s.reworkRate30d.agent)}</div><div class="hint">agent vs human ${pct(s.reworkRate30d.human)}</div></div>
    <div class="card"><div class="label">Revert rate</div><div class="value">${pct(s.revertRate.agent)}</div><div class="hint">agent vs human ${pct(s.revertRate.human)}</div></div>
  </div>

  <h2>Line survival by horizon</h2>
  <table>
    <thead><tr><th>Horizon</th><th>Agent code</th><th>Human code</th><th class="r">Agent n</th><th class="r">Human n</th></tr></thead>
    <tbody>${survivalRows}</tbody>
  </table>

  <h2>Agent comparison</h2>
  <table>
    <thead><tr><th>Agent</th><th class="r">Changes</th><th class="r">Lines added</th><th class="r">Rework 30d</th><th class="r">Revert rate</th><th class="r">MRS</th><th class="r">Bill / mo</th></tr></thead>
    <tbody>${agentRows || '<tr><td colspan="7" class="muted">No agent-attributed changes in this window.</td></tr>'}</tbody>
  </table>

  <h2>Hygiene findings in added code</h2>
  <table>
    <thead><tr><th>Rule</th><th>Description</th><th class="r">Count</th><th class="r">Weight</th></tr></thead>
    <tbody>${findingsRows || '<tr><td colspan="4" class="muted">No findings.</td></tr>'}</tbody>
  </table>

  <h2>Highest-risk changes</h2>
  <table>
    <thead><tr><th>Change</th><th>Attribution</th><th class="r">Added</th><th class="r">Rework 30d</th><th class="r">Reverted</th><th class="r">MRS</th><th class="r">Bill / mo</th></tr></thead>
    <tbody>${units.map(unitRow).join('')}</tbody>
  </table>

  <h2>Methodology</h2>
  <table>
    <thead><tr><th>Metric</th><th>Definition</th></tr></thead>
    <tbody>${methodRows}</tbody>
  </table>

  <footer>
    Generated by MergeBill${opts.generatedBy ? ` (${escapeHtml(opts.generatedBy)})` : ''} · engine v${escapeHtml(report.engineVersion)} · schema v${report.schemaVersion}.
    Every number in this report is deterministic: no AI or ML is used in any calculation.
    Bill assumptions: $${report.config.hourlyRate}/hour, ${report.config.minutesPerLine} minutes per reworked line; range 0.75×–1.5×.
  </footer>
</div>
</body>
</html>
`;
}
