import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';

export interface CommitOpts {
  daysAgo: number;
  authorName?: string;
  authorEmail?: string;
  now?: Date;
}

export class FixtureRepo {
  dir: string;
  now: Date;

  constructor(now = new Date()) {
    this.dir = mkdtempSync(join(tmpdir(), 'mergebill-fixture-'));
    this.now = now;
    this.git(['init', '-b', 'main']);
    this.git(['config', 'user.name', 'Fixture Human']);
    this.git(['config', 'user.email', 'human@example.com']);
    this.git(['config', 'commit.gpgsign', 'false']);
  }

  git(args: string[], env: Record<string, string> = {}): string {
    return execFileSync('git', args, {
      cwd: this.dir,
      encoding: 'utf8',
      env: { ...process.env, ...env },
    }).trim();
  }

  private dateEnv(daysAgo: number): Record<string, string> {
    const ts = Math.floor(this.now.getTime() / 1000 - daysAgo * 86400);
    const iso = new Date(ts * 1000).toISOString().replace(/\.\d+Z$/, '+0000');
    return { GIT_AUTHOR_DATE: iso, GIT_COMMITTER_DATE: iso };
  }

  writeFiles(files: Record<string, string | null>): void {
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

  commit(message: string, files: Record<string, string | null>, opts: CommitOpts): string {
    this.writeFiles(files);
    this.git(['add', '-A']);
    const env = {
      ...this.dateEnv(opts.daysAgo),
      GIT_AUTHOR_NAME: opts.authorName ?? 'Fixture Human',
      GIT_AUTHOR_EMAIL: opts.authorEmail ?? 'human@example.com',
      GIT_COMMITTER_NAME: opts.authorName ?? 'Fixture Human',
      GIT_COMMITTER_EMAIL: opts.authorEmail ?? 'human@example.com',
    };
    this.git(['commit', '--allow-empty', '-m', message], env);
    return this.head();
  }

  branch(name: string): void {
    this.git(['checkout', '-b', name]);
  }

  checkout(name: string): void {
    this.git(['checkout', name]);
  }

  /** Merge without fast-forward, with controlled dates. */
  merge(branchName: string, message: string, opts: CommitOpts): string {
    const env = {
      ...this.dateEnv(opts.daysAgo),
      GIT_AUTHOR_NAME: 'Fixture Human',
      GIT_AUTHOR_EMAIL: 'human@example.com',
      GIT_COMMITTER_NAME: 'Fixture Human',
      GIT_COMMITTER_EMAIL: 'human@example.com',
    };
    this.git(['merge', '--no-ff', '-m', message, branchName], env);
    return this.head();
  }

  head(): string {
    return this.git(['rev-parse', 'HEAD']);
  }

  cleanup(): void {
    rmSync(this.dir, { recursive: true, force: true });
  }
}

export function lines(prefix: string, count: number, start = 0): string {
  return Array.from({ length: count }, (_, i) => `export const ${prefix}${i + 1} = ${start + i + 1};`).join('\n') + '\n';
}
