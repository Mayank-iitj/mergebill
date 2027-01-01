#!/usr/bin/env node
/**
 * Generates the demo workspace: three synthetic git repositories with realistic
 * history (agent and human contributions, rework, reverts, findings), analyzed
 * by the real MergeBill engine. Output: apps/web/src/data/demo.json
 *
 * Deterministic: seeded RNG, synthetic dates relative to a fixed "now".
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeRepo, METHODOLOGY } from '../packages/engine/dist/index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, '..', 'apps', 'web', 'src', 'data', 'demo.json');
const NOW = new Date('2027-01-01T00:00:00Z');

// ---------- deterministic RNG ----------
function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function makeRng(seed) {
  const r = mulberry32(seed);
  return {
    next: r,
    pick: (arr) => arr[Math.floor(r() * arr.length)],
    chance: (p) => r() < p,
    range: (lo, hi) => lo + r() * (hi - lo),
    normal: (mean, sd) => {
      const u = Math.max(1e-9, r());
      const v = Math.max(1e-9, r());
      const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
      return mean + z * sd;
    },
  };
}

// ---------- agent profiles ----------
const HUMANS = [
  ['Priya Nair', 'priya@acme.dev'],
  ['Tom Becker', 'tom@acme.dev'],
  ['Lena Fischer', 'lena@acme.dev'],
  ['Arjun Rao', 'arjun@acme.dev'],
];
const PROFILES = {
  copilot: { prefix: 'copilot/', style: 'author', author: 'GitHub Copilot', email: 'copilot@github.com', rework: [0.21, 0.09], sloppy: 0.38, revert: 0.045, dup: 0.28 },
  cursor: { prefix: 'cursor/', style: 'author', author: 'Cursor Agent', email: 'cursoragent@cursor.com', rework: [0.16, 0.07], sloppy: 0.28, revert: 0.03, dup: 0.22 },
  'claude-code': { prefix: 'claude/', style: 'trailer', trailer: 'Co-authored-by: Claude <noreply@anthropic.com>', rework: [0.11, 0.05], sloppy: 0.15, revert: 0.02, dup: 0.12 },
  codex: { prefix: 'codex/', style: 'trailer', trailer: 'Co-authored-by: OpenAI Codex <codex@openai.com>', rework: [0.18, 0.08], sloppy: 0.23, revert: 0.05, dup: 0.18 },
  devin: { prefix: 'devin/', style: 'author', author: 'devin-ai-integration[bot]', email: 'devin-ai-integration[bot]@users.noreply.github.com', rework: [0.34, 0.11], sloppy: 0.46, revert: 0.12, dup: 0.32 },
  openhands: { prefix: 'openhands/', style: 'author', author: 'openhands-agent', email: 'openhands@all-hands.dev', rework: [0.25, 0.09], sloppy: 0.34, revert: 0.06, dup: 0.24 },
  human: { prefix: 'feat/', style: 'human', rework: [0.08, 0.04], sloppy: 0.05, revert: 0.01, dup: 0.05 },
};

// ---------- git fixture ----------
class Repo {
  constructor(name, seed) {
    this.name = name;
    this.dir = mkdtempSync(join(tmpdir(), `mergebill-${name}-`));
    this.rng = makeRng(seed);
    this.git(['init', '-b', 'main']);
    this.git(['config', 'user.name', 'Acme Bot']);
    this.git(['config', 'user.email', 'bot@acme.dev']);
    this.git(['config', 'commit.gpgsign', 'false']);
  }
  git(args, env = {}) {
    return execFileSync('git', args, { cwd: this.dir, encoding: 'utf8', env: { ...process.env, ...env } }).trim();
  }
  envFor(daysAgo, author, email) {
    const ts = Math.floor(NOW.getTime() / 1000 - daysAgo * 86400);
    const iso = new Date(ts * 1000).toISOString().replace(/\.\d+Z$/, '+0000');
    return {
      GIT_AUTHOR_DATE: iso,
      GIT_COMMITTER_DATE: iso,
      GIT_AUTHOR_NAME: author,
      GIT_AUTHOR_EMAIL: email,
      GIT_COMMITTER_NAME: author,
      GIT_COMMITTER_EMAIL: email,
    };
  }
  writeFiles(files) {
    for (const [p, content] of Object.entries(files)) {
      const full = join(this.dir, p);
      if (content === null) {
        if (existsSync(full)) unlinkSync(full);
        continue;
      }
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content);
    }
  }
  commit(daysAgo, author, email, message, files) {
    this.writeFiles(files);
    this.git(['add', '-A']);
    this.git(['commit', '--allow-empty', '-m', message], this.envFor(daysAgo, author, email));
  }
  branch(prefix, slug) {
    this.git(['checkout', '-b', `${prefix}${slug}`]);
    return `${prefix}${slug}`;
  }
  checkoutMain() {
    this.git(['checkout', 'main']);
  }
  merge(daysAgo, branch, message) {
    this.git(['merge', '--no-ff', '-m', message, branch], this.envFor(daysAgo, 'Priya Nair', 'priya@acme.dev'));
    return this.git(['rev-parse', 'HEAD']);
  }
}

// ---------- code generators ----------
const TS_ISSUES = [
  { id: 'console-log', weight: 1, make: (n) => `  console.log("debug ${n}", payload);` },
  { id: 'explicit-any', weight: 1, make: (n) => `  const payload${n}: any = items as any;` },
  { id: 'todo', weight: 1, make: (n) => `  // TODO: handle ${n} edge cases` },
  { id: 'debugger', weight: 3, make: () => `  debugger;` },
  { id: 'empty-catch', weight: 3, make: () => `  try { return total; } catch (err) {}` },
];
const PY_ISSUES = [
  { id: 'todo', weight: 1, make: (n) => `    # TODO: handle ${n} edge cases` },
  { id: 'bare-except', weight: 3, make: () => `    try:\n        return total\n    except:\n        pass` },
];

function camel(s) {
  return s.replace(/[-_/](\w)/g, (_, c) => c.toUpperCase());
}

function genTs(rng, name, opts) {
  const lines = [];
  const fns = 3 + Math.floor(rng.next() * 3);
  lines.push(`import { ok } from './result';`);
  lines.push('');
  lines.push(`export interface ${camel(name)}Item { id: string; value: number; }`);
  lines.push('');
  const issueCount = opts.sloppy ? (rng.chance(opts.sloppy) ? 1 + Math.floor(rng.next() * 2.4) : 0) : 0;
  const issuesAt = new Set();
  for (let i = 0; i < issueCount; i++) issuesAt.add(Math.floor(rng.next() * fns));
  for (let f = 0; f < fns; f++) {
    lines.push(`export function ${camel(name)}${f}(items: ${camel(name)}Item[]): number {`);
    lines.push(`  let total = 0;`);
    if (issuesAt.has(f)) {
      const issue = rng.pick(TS_ISSUES);
      lines.push(issue.make(f));
    }
    lines.push(`  for (const item of items) {`);
    lines.push(`    if (item.value > ${f}) {`);
    lines.push(`      total += item.value;`);
    lines.push(`    } else if (item.value < 0) {`);
    lines.push(`      total -= item.value;`);
    lines.push(`    }`);
    lines.push(`  }`);
    lines.push(`  return ok(total) ? total : 0;`);
    lines.push(`}`);
    lines.push('');
  }
  if (opts.dup) {
    // Copy-pasted validation boilerplate, repeated inside the same change.
    for (let k = 0; k < 2; k++) {
      lines.push(`export function validate${camel(name)}${k}(input: ${camel(name)}Item[]): boolean {`);
      lines.push(`  if (!Array.isArray(input)) { return false; }`);
      lines.push(`  for (const row of input) {`);
      lines.push(`    if (typeof row.id !== 'string') { return false; }`);
      lines.push(`    if (typeof row.value !== 'number') { return false; }`);
      lines.push(`    if (row.value > 100000) { return false; }`);
      lines.push(`    if (row.id.length === 0) { return false; }`);
      lines.push(`    if (row.id.length > 200) { return false; }`);
      lines.push(`    if (Number.isNaN(row.value)) { return false; }`);
      lines.push(`    if (!row.id.trim()) { return false; }`);
      lines.push(`  }`);
      lines.push(`  return true;`);
      lines.push(`}`);
      lines.push('');
    }
  }
  return lines.join('\n');
}

function genTsTest(rng, name) {
  return [
    `import { describe, it, expect } from 'vitest';`,
    `import { ${camel(name)}0 } from '../src/${name}';`,
    ``,
    `describe('${name}', () => {`,
    `  it('handles basic input', () => {`,
    `    expect(${camel(name)}0([{ id: 'a', value: 1 }])).toBeGreaterThan(0);`,
    `  });`,
    `  it('handles negative input', () => {`,
    `    expect(${camel(name)}0([{ id: 'a', value: -1 }])).toBeGreaterThanOrEqual(0);`,
    `  });`,
    `});`,
    '',
  ].join('\n');
}

function genPy(rng, name, opts) {
  const lines = [];
  const fns = 3 + Math.floor(rng.next() * 3);
  const issueCount = opts.sloppy ? (rng.chance(opts.sloppy) ? 1 + Math.floor(rng.next() * 2.2) : 0) : 0;
  const issuesAt = new Set();
  for (let i = 0; i < issueCount; i++) issuesAt.add(Math.floor(rng.next() * fns));
  lines.push(`"""${name} module."""`);
  lines.push('');
  for (let f = 0; f < fns; f++) {
    lines.push(`def ${name.replace(/-/g, '_')}_${f}(items):`);
    lines.push(`    total = 0`);
    lines.push(`    for item in items:`);
    lines.push(`        if item.value > ${f}:`);
    lines.push(`            total += item.value`);
    lines.push(`        elif item.value < 0:`);
    lines.push(`            total -= item.value`);
    if (issuesAt.has(f)) {
      const issue = rng.pick(PY_ISSUES);
      lines.push(issue.make(f));
    }
    lines.push(`    return total`);
    lines.push('');
  }
  if (opts.dup) {
    for (let k = 0; k < 2; k++) {
      lines.push(`def validate_${name.replace(/-/g, '_')}_${k}(rows):`);
      lines.push(`    if not isinstance(rows, list):`);
      lines.push(`        return False`);
      lines.push(`    for row in rows:`);
      lines.push(`        if not isinstance(row.id, str):`);
      lines.push(`            return False`);
      lines.push(`        if not isinstance(row.value, (int, float)):`);
      lines.push(`            return False`);
      lines.push(`        if row.value > 100000:`);
      lines.push(`            return False`);
      lines.push(`        if len(row.id) == 0:`);
      lines.push(`            return False`);
      lines.push(`        if len(row.id) > 200:`);
      lines.push(`            return False`);
      lines.push(`    return True`);
      lines.push('');
    }
  }
  return lines.join('\n');
}

// ---------- repo plans ----------
const REPOS = [
  {
    name: 'storefront-web',
    seed: 1042,
    lang: 'ts',
    domain: 'checkout',
    units: 30,
    mix: [['copilot', 0.36], ['cursor', 0.3], ['claude-code', 0.14], ['human', 0.2]],
    prStart: 410,
  },
  {
    name: 'billing-api',
    seed: 2207,
    lang: 'py',
    domain: 'ledger',
    units: 26,
    mix: [['claude-code', 0.34], ['copilot', 0.14], ['codex', 0.15], ['openhands', 0.1], ['human', 0.27]],
    prStart: 780,
  },
  {
    name: 'mobile-gateway',
    seed: 3311,
    lang: 'ts',
    domain: 'gateway',
    units: 20,
    mix: [['devin', 0.32], ['codex', 0.24], ['copilot', 0.14], ['cursor', 0.08], ['human', 0.22]],
    prStart: 120,
  },
];

function weightedPick(rng, mix) {
  const r = rng.next();
  let acc = 0;
  for (const [k, p] of mix) {
    acc += p;
    if (r <= acc) return k;
  }
  return mix[mix.length - 1][0];
}

function buildRepo(plan) {
  const repo = new Repo(plan.name, plan.seed);
  const rng = makeRng(plan.seed * 7 + 3);
  const ext = plan.lang === 'py' ? 'py' : 'ts';
  const srcDir = plan.lang === 'py' ? 'services' : 'src';

  // Initial commit
  repo.commit(
    355,
    'Priya Nair',
    'priya@acme.dev',
    'chore: bootstrap repository',
    {
      'README.md': `# ${plan.name}\n\nDemo repository for the MergeBill workspace.\n`,
      [`${srcDir}/index.${ext}`]: plan.lang === 'py' ? '"""Service entrypoint."""\n\nVERSION = "1.0.0"\n' : 'export const version = "1.0.0";\n',
    },
  );

  const count = plan.units;
  const firstDay = 348;
  const lastDay = 9;
  const step = (firstDay - lastDay) / count;
  const plans = [];
  for (let i = 0; i < count; i++) {
    const mergeDay = Math.round(firstDay - i * step - rng.range(0, step * 0.35));
    plans.push({ i, mergeDay });
  }
  plans.sort((a, b) => b.mergeDay - a.mergeDay); // oldest first

  const events = []; // {at, kind, ...}
  const usedNames = new Set();

  const flushEvents = (beforeDay) => {
    const due = events.filter((e) => e.at >= beforeDay).sort((a, b) => b.at - a.at);
    for (const ev of due) {
      const idx = events.indexOf(ev);
      events.splice(idx, 1);
      const human = HUMANS[Math.floor(rng.next() * HUMANS.length)];
      if (ev.kind === 'revert') {
        repo.commit(
          ev.at,
          human[0],
          human[1],
          `Revert "Merge pull request #${ev.pr} from acme/${ev.branch}"\n\nThis reverts commit ${ev.mergeSha}.`,
          { [ev.path]: null },
        );
      } else if (ev.kind === 'fix') {
        const keep = ev.keepLines;
        const head = ev.originalLines.slice(0, keep);
        const suffix = [
          `// Refactored during review follow-up by ${human[0]}.`,
          `export function ${camel(ev.slug)}Fixed(input: unknown): number {`,
          `  if (!Array.isArray(input)) { return 0; }`,
          `  return input.length;`,
          `}`,
          '',
        ];
        repo.commit(ev.at, human[0], human[1], `fix: correct ${ev.name} after review feedback`, {
          [ev.path]: head.join('\n') + '\n' + suffix.join('\n'),
        });
      }
    }
  };

  for (const p of plans) {
    const { i, mergeDay } = p;
    flushEvents(mergeDay);

    const kind = weightedPick(rng, plan.mix);
    const profile = PROFILES[kind];
    const slugBase = rng.pick(['sync', 'retry', 'parse', 'route', 'cache', 'queue', 'limit', 'audit', 'refund', 'invoice', 'session', 'dispatch', 'ledger', 'token']);
    let slug = `${slugBase}-${i + 1}`;
    while (usedNames.has(slug)) slug = `${slugBase}-${i + 1}-${Math.floor(rng.next() * 99)}`;
    usedNames.add(slug);
    const filePath = `${srcDir}/${plan.domain}/${slug}.${ext}`;
    const sloppy = rng.chance(profile.sloppy);
    const dup = rng.chance(profile.dup);
    const content = plan.lang === 'py' ? genPy(rng, slug, { sloppy, dup }) : genTs(rng, slug, { sloppy, dup });
    const originalLines = content.split('\n');

    let author;
    let email;
    let message;
    let branchPrefix = profile.prefix;
    if (kind === 'human') {
      const h = HUMANS[Math.floor(rng.next() * HUMANS.length)];
      author = h[0];
      email = h[1];
      branchPrefix = rng.chance(0.5) ? 'feat/' : 'fix/';
      message = `${rng.chance(0.5) ? 'feat' : 'fix'}: add ${slug} handling`;
    } else if (profile.style === 'trailer') {
      const h = HUMANS[Math.floor(rng.next() * HUMANS.length)];
      author = h[0];
      email = h[1];
      message = `Add ${slug} handling\n\n${profile.trailer}`;
    } else {
      author = profile.author;
      email = profile.email;
      message = `Add ${slug} handling`;
    }

    const branch = repo.branch(branchPrefix, slug);
    const files = { [filePath]: content };
    if (rng.chance(kind === 'human' ? 0.5 : 0.38)) {
      files[`tests/${slug}.test.${ext}`] = plan.lang === 'py' ? `def test_${slug.replace(/-/g, '_')}():\n    assert True\n` : genTsTest(rng, slug);
    }
    repo.commit(mergeDay + 1, author, email, message, files);
    repo.checkoutMain();
    const mergeMessage = `Merge pull request #${plan.prStart + i} from acme/${branch}`;
    const mergeSha = repo.merge(mergeDay, branch, mergeMessage);

    // Rework or revert events
    const doRevert = kind !== 'human' && rng.chance(profile.revert);
    if (doRevert) {
      const at = Math.max(2, mergeDay - Math.round(rng.range(2, 6)));
      events.push({ at, kind: 'revert', pr: plan.prStart + i, branch, mergeSha, path: filePath });
    } else if (rng.chance(kind === 'human' ? 0.45 : 0.72)) {
      const reworkFrac = Math.min(0.7, Math.max(0.03, rng.normal(profile.rework[0], profile.rework[1])));
      const at = Math.max(2, mergeDay - Math.round(rng.range(2, 22)));
      const keepLines = Math.max(2, Math.round(originalLines.length * (1 - reworkFrac)));
      events.push({
        at,
        kind: 'fix',
        slug,
        name: slug,
        path: filePath,
        keepLines,
        originalLines,
      });
    }
  }
  flushEvents(0);
  repo.checkoutMain();
  return repo;
}

// ---------- run ----------
const started = Date.now();
const repos = [];
for (const plan of REPOS) {
  const repo = buildRepo(plan);
  process.stdout.write(`Built ${plan.name} (${plan.units} units), analyzing...\n`);
  const report = analyzeRepo(repo.dir, { months: 12, now: NOW, config: { hourlyRate: 85, minutesPerLine: 4 } });
  report.repo.name = `acme/${plan.name}`;
  report.repo.path = '';
  repos.push(report);
  process.stdout.write(
    `  ${plan.name}: units=${report.summary.units} agent=${report.summary.agentUnits} bill=$${Math.round(report.summary.bill?.mid ?? 0)}/mo mrs=${report.summary.mrs.overall}\n`,
  );
  rmSync(repo.dir, { recursive: true, force: true });
}

const data = {
  org: {
    name: 'Acme Labs',
    slug: 'acme-labs',
    plan: 'Scale',
    members: 14,
    hourlyRate: 85,
    minutesPerLine: 4,
    currency: 'USD',
  },
  generatedAt: NOW.toISOString(),
  analyzedAt: NOW.toISOString(),
  note: 'Synthetic demo repositories analyzed by the real MergeBill engine. Every number is computed deterministically from git history.',
  repos,
  methodology: METHODOLOGY,
};
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(data));
const kb = Math.round(JSON.stringify(data).length / 1024);
process.stdout.write(`Wrote ${OUT} (${kb} KB) in ${((Date.now() - started) / 1000).toFixed(1)}s\n`);
