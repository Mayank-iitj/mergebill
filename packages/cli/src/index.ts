#!/usr/bin/env node
import { writeFileSync } from 'node:fs';
import { analyzeRepo, ENGINE_VERSION, type HorizonKey, type RepoReport, type UnitMetrics } from '@mergebill/engine';
import { renderHtmlReport } from './html.js';
import { horizonLabel, int, money, num, pct, renderTable, riskBand, engineerDays, type Column } from './util.js';

const HELP = `MergeBill — the maintenance bill for AI-written code

Usage
  mergebill scan [path] [options]

Options
  --months <n>        Months of first-parent history to analyze (default 12)
  --max-units <n>     Maximum merged changes to analyze, newest first (default 400)
  --rate <usd>        Loaded engineer hourly rate (default 85)
  --minutes <n>       Minutes to rework one line (default 4)
  --out <file>        Write the full JSON report
  --html <file>       Write a standalone HTML report
  --json              Print the JSON report to stdout instead of the terminal report
  --fail-over <mrs>   Exit with code 1 when the overall MRS is above this threshold
  --no-color          Disable ANSI colors
  --quiet             Only print the headline bill
  --version           Print the engine version
  --help              Show this help

Examples
  npx mergebill scan .
  npx mergebill scan ~/code/api --months 18 --out report.json --html report.html
  npx mergebill scan . --fail-over 60 --json > report.json
`;

interface Args {
  command: string;
  path: string;
  months: number;
  maxUnits: number;
  rate: number;
  minutes: number;
  out?: string;
  html?: string;
  json: boolean;
  failOver?: number;
  noColor: boolean;
  quiet: boolean;
}

function parseArgs(argv: string[]): Args | 'help' | 'version' {
  const args: Args = {
    command: 'scan',
    path: '.',
    months: 12,
    maxUnits: 400,
    rate: 85,
    minutes: 4,
    json: false,
    noColor: false,
    quiet: false,
  };
  let i = 0;
  if (argv[0] && !argv[0].startsWith('-') && argv[0] !== 'scan') {
    // allow "mergebill /path" as shorthand for scan
    args.path = argv[0];
    i = 1;
  } else if (argv[0] === 'scan') {
    i = 1;
  }
  for (; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`Missing value for ${a}`);
      return v;
    };
    switch (a) {
      case '--help':
      case '-h':
        return 'help';
      case '--version':
      case '-v':
        return 'version';
      case '--months':
        args.months = Number(next());
        break;
      case '--max-units':
        args.maxUnits = Number(next());
        break;
      case '--rate':
        args.rate = Number(next());
        break;
      case '--minutes':
        args.minutes = Number(next());
        break;
      case '--out':
      case '-o':
        args.out = next();
        break;
      case '--html':
        args.html = next();
        break;
      case '--json':
        args.json = true;
        break;
      case '--fail-over':
        args.failOver = Number(next());
        break;
      case '--no-color':
        args.noColor = true;
        break;
      case '--quiet':
        args.quiet = true;
        break;
      default:
        if (a.startsWith('-')) throw new Error(`Unknown option ${a}. Run mergebill --help`);
        args.path = a;
    }
  }
  for (const [k, v] of Object.entries({ months: args.months, maxUnits: args.maxUnits, rate: args.rate, minutes: args.minutes })) {
    if (!Number.isFinite(v) || v <= 0) throw new Error(`Invalid value for ${k}`);
  }
  return args;
}

function makeColors(enabled: boolean) {
  const wrap = (code: string) => (s: string) => (enabled ? `\u001b[${code}m${s}\u001b[0m` : s);
  return {
    bold: wrap('1'),
    dim: wrap('2'),
    red: wrap('31'),
    green: wrap('32'),
    yellow: wrap('33'),
    blue: wrap('34'),
    magenta: wrap('35'),
    cyan: wrap('36'),
    gray: wrap('90'),
  };
}

type Colors = ReturnType<typeof makeColors>;

function mrsColor(mrs: number | null, c: Colors): ((s: string) => string) | null {
  const band = riskBand(mrs);
  if (band === 'critical' || band === 'high') return c.red;
  if (band === 'moderate') return c.yellow;
  if (band === 'low') return c.green;
  return c.gray;
}

function survivalBar(v: number | null, width = 22): string {
  if (v === null) return '·'.repeat(width);
  const filled = Math.round(Math.max(0, Math.min(1, v)) * width);
  return '█'.repeat(filled) + '░'.repeat(width - filled);
}

export function renderTerminal(report: RepoReport, colors: Colors, quiet = false): string {
  const s = report.summary;
  const c = colors;
  const lines: string[] = [];
  const hrs = report.config.hourlyRate;
  const equivDays = s.bill ? engineerDays(s.bill.mid, hrs) : null;

  lines.push('');
  lines.push(`  ${c.bold('MergeBill')} ${c.gray(`· maintenance report · engine v${report.engineVersion}`)}`);
  lines.push(`  ${c.bold(report.repo.name)} ${c.gray(`on ${report.repo.defaultBranch} · ${s.windowStart?.slice(0, 10) ?? '—'} → ${s.windowEnd?.slice(0, 10) ?? '—'}`)}`);
  lines.push('');
  lines.push(
    `  ${c.bold('Maintenance bill')}  ${c.bold(c.cyan(s.bill ? `${money(s.bill.mid)}/mo` : 'not enough matured data'))}` +
      (s.bill ? c.gray(`  (range ${money(s.bill.low)} – ${money(s.bill.high)})`) : ''),
  );
  if (s.bill && equivDays !== null) {
    lines.push(`  ${c.gray(`≈ ${equivDays.toFixed(1)} engineer-days per month at $${hrs}/h, ${report.config.minutesPerLine} min per reworked line`)}`);
  }
  if (s.billHumanBaseline !== null) {
    lines.push(`  ${c.gray(`human-code baseline: ${money(s.billHumanBaseline)}/mo`)}`);
  }
  if (quiet) return lines.join('\n') + '\n';

  lines.push('');
  const kpiRows = [
    { k: 'Merged changes analyzed', v: `${int(s.units)}  ${c.gray(`(${int(s.agentUnits)} agent · ${int(s.humanUnits)} human)`)}` },
    { k: 'Lines added', v: `${int(s.addedLines)}  ${c.gray(`(${int(s.agentAddedLines)} agent)`)}` },
    { k: '30-day rework rate', v: `${c.bold(pct(s.reworkRate30d.agent))} agent ${c.gray(`vs ${pct(s.reworkRate30d.human)} human`)}` },
    { k: 'Revert rate (30d)', v: `${c.bold(pct(s.revertRate.agent))} agent ${c.gray(`vs ${pct(s.revertRate.human)} human`)}` },
    { k: 'Maintenance Risk Score', v: `${c.bold(s.mrs.overall === null ? '—' : num(s.mrs.overall, 0))} overall ${c.gray(`· agent ${s.mrs.agent === null ? '—' : num(s.mrs.agent, 0)} · human ${s.mrs.human === null ? '—' : num(s.mrs.human, 0)}`)}` },
    { k: 'Hygiene findings / kLOC', v: `${c.bold(num(s.findingsPerKloc.agent, 1))} agent ${c.gray(`vs ${num(s.findingsPerKloc.human, 1)} human`)}` },
  ];
  for (const row of kpiRows) lines.push(`  ${row.k.padEnd(26)} ${row.v}`);
  lines.push('');

  lines.push(`  ${c.bold('Line survival by horizon')} ${c.gray('(fraction of added lines still untouched)')}`);
  for (const p of report.survival) {
    const aBar = c.blue(survivalBar(p.agent));
    const hBar = c.gray(survivalBar(p.human));
    lines.push(
      `  ${horizonLabel(p.horizon).padEnd(10)} agent ${aBar} ${pct(p.agent).padStart(6)} ${c.gray(`n=${p.agentN}`).padEnd(14)}  human ${hBar} ${pct(p.human).padStart(6)} ${c.gray(`n=${p.humanN}`)}`,
    );
  }
  lines.push('');

  if (report.agents.length) {
    lines.push(`  ${c.bold('Agent comparison')}`);
    const cols: Column<(typeof report.agents)[number]>[] = [
      { header: 'Agent', value: (r) => r.label, width: 20 },
      { header: 'Changes', align: 'right', value: (r) => int(r.units) },
      { header: 'Lines', align: 'right', value: (r) => int(r.added) },
      { header: 'Rework30', align: 'right', value: (r) => pct(r.reworkRate30d) },
      { header: 'Reverts', align: 'right', value: (r) => pct(r.revertRate) },
      { header: 'MRS', align: 'right', value: (r) => (r.mrs === null ? '—' : num(r.mrs, 0)), color: (r) => mrsColor(r.mrs, c) },
      { header: 'Bill/mo', align: 'right', value: (r) => money(r.billMid) },
    ];
    lines.push(renderTable(report.agents, cols));
    lines.push('');
  }

  const risky = [...report.units]
    .filter((u) => u.mrs !== null)
    .sort((a, b) => (b.mrs as number) - (a.mrs as number))
    .slice(0, 8);
  if (risky.length) {
    lines.push(`  ${c.bold('Highest-risk changes')}`);
    const cols: Column<UnitMetrics>[] = [
      { header: 'PR', value: (u) => (u.prNumber ? `#${u.prNumber}` : u.sha.slice(0, 7)), width: 7 },
      { header: 'Attribution', value: (u) => (u.attribution.kind === 'agent' ? u.attribution.agentLabel ?? 'agent' : u.attribution.kind), width: 16 },
      { header: 'Added', align: 'right', value: (u) => int(u.size.added) },
      { header: 'Rework30', align: 'right', value: (u) => pct(u.rework['30d']) },
      { header: 'MRS', align: 'right', value: (u) => (u.mrs === null ? '—' : num(u.mrs, 0)), color: (u) => mrsColor(u.mrs, c) },
      { header: 'Title', value: (u) => u.title.replace(/^Merge pull request #\d+ from \S+\s*/, '').slice(0, 44) },
    ];
    lines.push(renderTable(risky, cols));
    lines.push('');
  }

  const ruleCounts = new Map<string, number>();
  for (const u of report.units) for (const f of u.hygiene.findings) ruleCounts.set(f.ruleId, (ruleCounts.get(f.ruleId) ?? 0) + 1);
  if (ruleCounts.size) {
    lines.push(`  ${c.bold('Hygiene findings in added code')}  ${c.gray([...ruleCounts.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ×${n}`).join(' · '))}`);
    lines.push('');
  }

  lines.push(`  ${c.gray(`Methodology: every metric is deterministic and documented in docs/methodology. Analysis took ${report.units.length} merged changes.`)}`);
  lines.push('');
  return lines.join('\n');
}

function main(): void {
  let parsed: Args | 'help' | 'version';
  try {
    parsed = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`Error: ${(err as Error).message}`);
    process.exit(2);
  }
  if (parsed === 'help') {
    process.stdout.write(HELP);
    return;
  }
  if (parsed === 'version') {
    process.stdout.write(`${ENGINE_VERSION}\n`);
    return;
  }
  const args = parsed;
  const t0 = Date.now();
  let report: RepoReport;
  try {
    report = analyzeRepo(args.path, {
      months: args.months,
      maxUnits: args.maxUnits,
      config: { hourlyRate: args.rate, minutesPerLine: args.minutes },
    });
  } catch (err) {
    console.error(`Error: ${(err as Error).message}`);
    process.exit(2);
  }

  if (args.out) {
    writeFileSync(args.out, JSON.stringify(report, null, 2));
  }
  if (args.html) {
    writeFileSync(args.html, renderHtmlReport(report));
  }
  if (args.json) {
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  } else {
    const colors = makeColors(Boolean(process.stdout.isTTY) && !args.noColor && !process.env.NO_COLOR);
    process.stdout.write(renderTerminal(report, colors, args.quiet));
    if (!args.quiet) {
      const secs = ((Date.now() - t0) / 1000).toFixed(1);
      const written: string[] = [];
      if (args.out) written.push(args.out);
      if (args.html) written.push(args.html);
      if (written.length) process.stdout.write(`  Wrote ${written.join(', ')} in ${secs}s\n\n`);
    }
  }
  if (args.failOver !== undefined) {
    const overall = report.summary.mrs.overall;
    if (overall !== null && overall > args.failOver) {
      console.error(`MRS ${overall.toFixed(0)} is above threshold ${args.failOver}`);
      process.exit(1);
    }
  }
}

main();
