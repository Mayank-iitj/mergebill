import { execFileSync } from 'node:child_process';

export interface GitResult {
  ok: boolean;
  stdout: string;
  stderr: string;
}

export function git(args: string[], cwd: string, opts: { maxBuffer?: number } = {}): GitResult {
  try {
    const stdout = execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      maxBuffer: opts.maxBuffer ?? 256 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', LC_ALL: 'C' },
    });
    return { ok: true, stdout, stderr: '' };
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    return { ok: false, stdout: String(e.stdout ?? ''), stderr: String(e.stderr ?? e.message ?? '') };
  }
}

export function mustGit(args: string[], cwd: string): string {
  const r = git(args, cwd);
  if (!r.ok) throw new Error(`git ${args.join(' ')} failed: ${r.stderr.slice(0, 400)}`);
  return r.stdout;
}

export function isGitRepo(path: string): boolean {
  return git(['rev-parse', '--git-dir'], path).ok;
}

export function repoRoot(path: string): string {
  return mustGit(['rev-parse', '--show-toplevel'], path).trim();
}

export function currentBranch(path: string): string {
  const r = git(['symbolic-ref', '--short', 'HEAD'], path);
  return r.ok ? r.stdout.trim() : 'HEAD';
}

export function headSha(path: string): string {
  return mustGit(['rev-parse', 'HEAD'], path).trim();
}

export function commitCountFirstParent(path: string): number {
  return Number(mustGit(['rev-list', '--first-parent', '--count', 'HEAD'], path).trim());
}

export interface RawCommit {
  sha: string;
  parents: string[];
  authorName: string;
  authorEmail: string;
  committerName: string;
  committerEmail: string;
  timestamp: number; // committer time, seconds
  subject: string;
  body: string;
}

const REC = '\x1e';
const SEP = '\x1f';

export function parseCommitLog(out: string): RawCommit[] {
  const commits: RawCommit[] = [];
  for (const rec of out.split(REC)) {
    const trimmed = rec.replace(/^\n+/, '');
    if (!trimmed) continue;
    const parts = trimmed.split(SEP);
    if (parts.length < 9) continue;
    const [sha, parents, an, ae, cn, ce, ts, subject, ...rest] = parts;
    commits.push({
      sha,
      parents: parents.trim() ? parents.trim().split(' ') : [],
      authorName: an,
      authorEmail: ae,
      committerName: cn,
      committerEmail: ce,
      timestamp: Number(ts),
      subject,
      body: rest.join(SEP),
    });
  }
  return commits;
}

export function logFirstParent(path: string, revRange: string): RawCommit[] {
  const out = mustGit(
    [
      'log',
      '--first-parent',
      '--reverse',
      '--date-order',
      `--format=%H${SEP}%P${SEP}%an${SEP}%ae${SEP}%cn${SEP}%ce${SEP}%ct${SEP}%s${SEP}%b${REC}`,
      revRange,
    ],
    path,
  );
  return parseCommitLog(out);
}

export function logRange(path: string, range: string): RawCommit[] {
  const out = mustGit(
    [
      'log',
      '--reverse',
      `--format=%H${SEP}%P${SEP}%an${SEP}%ae${SEP}%cn${SEP}%ce${SEP}%ct${SEP}%s${SEP}%b${REC}`,
      range,
    ],
    path,
  );
  return parseCommitLog(out);
}

export interface NumstatEntry {
  path: string;
  added: number;
  deleted: number;
  binary: boolean;
}

export function diffNumstat(path: string, from: string, to: string): NumstatEntry[] {
  const out = git(['diff', '--numstat', '--find-renames', from, to], path).stdout;
  const entries: NumstatEntry[] = [];
  for (const line of out.split('\n')) {
    if (!line.trim()) continue;
    const [a, d, ...rest] = line.split('\t');
    const filePath = rest[rest.length - 1] ?? '';
    if (!filePath) continue;
    const binary = a === '-' || d === '-';
    entries.push({
      path: filePath,
      added: binary ? 0 : Number(a),
      deleted: binary ? 0 : Number(d),
      binary,
    });
  }
  return entries;
}

export interface AddedLine {
  file: string;
  line: number;
  content: string;
}

/** Parses `git diff -U0` output into added lines with new-file line numbers. */
export function diffAddedLines(path: string, from: string, to: string): AddedLine[] {
  const out = git(['diff', '-U0', '--find-renames', '--no-color', from, to], path).stdout;
  const result: AddedLine[] = [];
  let file = '';
  let newLine = 0;
  for (const raw of out.split('\n')) {
    if (raw.startsWith('+++ b/')) {
      file = raw.slice(6);
      continue;
    }
    if (raw.startsWith('+++ ')) {
      file = '';
      continue;
    }
    if (raw.startsWith('@@')) {
      const m = /\+(\d+)(?:,(\d+))?/.exec(raw);
      newLine = m ? Number(m[1]) : 0;
      continue;
    }
    if (raw.startsWith('+') && !raw.startsWith('+++')) {
      if (file) result.push({ file, line: newLine, content: raw.slice(1) });
      newLine += 1;
    }
  }
  return result;
}

export interface NameStatusEntry {
  status: string;
  from: string;
  to: string;
}

export function diffNameStatus(path: string, from: string, to: string, paths?: string[]): NameStatusEntry[] {
  const args = ['diff', '-M', '--name-status', '--no-color', from, to];
  if (paths && paths.length) args.push('--', ...paths);
  const out = git(args, path).stdout;
  const out2: NameStatusEntry[] = [];
  for (const line of out.split('\n')) {
    if (!line.trim()) continue;
    const parts = line.split('\t');
    const status = parts[0];
    if (status.startsWith('R') || status.startsWith('C')) {
      out2.push({ status: status[0], from: parts[1] ?? '', to: parts[2] ?? '' });
    } else {
      out2.push({ status: status[0], from: parts[1] ?? '', to: parts[1] ?? '' });
    }
  }
  return out2;
}

export function fileExistsAt(path: string, sha: string, filePath: string): boolean {
  return git(['cat-file', '-e', `${sha}:${filePath}`], path).ok;
}

export function readFileAt(path: string, sha: string, filePath: string): string | null {
  const r = git(['show', `${sha}:${filePath}`], path);
  return r.ok ? r.stdout : null;
}

/** Blame at a revision for one path. Returns commit sha per surviving line. */
export function blameShas(path: string, rev: string, filePath: string): string[] {
  const r = git(['blame', '--line-porcelain', '-M', '-C', rev, '--', filePath], path, {
    maxBuffer: 512 * 1024 * 1024,
  });
  if (!r.ok) return [];
  const shas: string[] = [];
  for (const line of r.stdout.split('\n')) {
    const m = /^([0-9a-f]{40}) \d+ \d+/.exec(line);
    if (m) shas.push(m[1]);
  }
  return shas;
}

export function commitFiles(path: string, sha: string): string[] {
  const out = git(['diff-tree', '--no-commit-id', '--name-only', '-r', '-M', '--root', sha], path).stdout;
  return out
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
}

/** First first-parent commit at or before the given epoch seconds, or null. */
export function firstParentAtOrBefore(path: string, epochSeconds: number): string | null {
  const r = git(['rev-list', '-1', '--first-parent', `--before=${epochSeconds}`, 'HEAD'], path);
  const sha = r.stdout.trim();
  return r.ok && sha ? sha : null;
}

export function mergeBase(path: string, a: string, b: string): string | null {
  const r = git(['merge-base', a, b], path);
  return r.ok ? r.stdout.trim() : null;
}

export function shortSha(sha: string): string {
  return sha.slice(0, 7);
}
