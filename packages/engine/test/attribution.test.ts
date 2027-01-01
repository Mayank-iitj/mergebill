import { describe, expect, it } from 'vitest';
import { attributeUnit, parseMergeSubject } from '../src/attribution.js';
import type { RawCommit } from '../src/git.js';

const sha = 'a'.repeat(40);
function commit(over: Partial<RawCommit> = {}): RawCommit {
  return {
    sha,
    parents: ['b'.repeat(40)],
    authorName: 'Dev Person',
    authorEmail: 'dev@example.com',
    committerName: 'Dev Person',
    committerEmail: 'dev@example.com',
    timestamp: 1700000000,
    subject: 'feat: add module',
    body: '',
    ...over,
  };
}

describe('attribution rules', () => {
  it('classifies a Copilot co-author trailer as high-confidence agent', () => {
    const a = attributeUnit({
      commits: [commit({ body: 'Co-authored-by: Copilot <175728472+Copilot@users.noreply.github.com>' })],
    });
    expect(a.kind).toBe('agent');
    expect(a.agent).toBe('copilot');
    expect(a.confidence).toBe('high');
    expect(a.evidence.some((e) => e.rule === 'commit-trailer')).toBe(true);
  });

  it('classifies a Cursor agent author email as high-confidence agent', () => {
    const a = attributeUnit({
      commits: [commit({ authorName: 'Cursor Agent', authorEmail: 'cursoragent@cursor.com' })],
    });
    expect(a.kind).toBe('agent');
    expect(a.agent).toBe('cursor');
    expect(a.confidence).toBe('high');
  });

  it('classifies the Claude Code generator signature', () => {
    const a = attributeUnit({
      commits: [commit({ body: 'Generated with [Claude Code](https://claude.com/claude-code)' })],
    });
    expect(a.kind).toBe('agent');
    expect(a.agent).toBe('claude-code');
    expect(a.confidence).toBe('high');
  });

  it('classifies a branch prefix only as medium confidence', () => {
    const a = attributeUnit({ commits: [commit()], branch: 'copilot/fix-login-bug' });
    expect(a.kind).toBe('agent');
    expect(a.agent).toBe('copilot');
    expect(a.confidence).toBe('medium');
    expect(a.evidence.some((e) => e.rule === 'branch-prefix')).toBe(true);
  });

  it('classifies a label only as medium confidence', () => {
    const a = attributeUnit({ commits: [commit()], labels: ['ai-generated'] });
    expect(a.kind).toBe('agent');
    expect(a.confidence).toBe('medium');
    expect(a.evidence.some((e) => e.rule === 'label')).toBe(true);
  });

  it('treats no signal as human with medium confidence', () => {
    const a = attributeUnit({ commits: [commit()] });
    expect(a.kind).toBe('human');
    expect(a.agent).toBeNull();
    expect(a.evidence[0].rule).toBe('no-agent-signal');
  });

  it('keeps agent attribution and flags humanTouched when a human edited the unit', () => {
    const a = attributeUnit({
      commits: [
        commit({ authorName: 'Copilot', authorEmail: 'copilot@github.com' }),
        commit({ sha: 'c'.repeat(40) }),
      ],
    });
    expect(a.kind).toBe('agent');
    expect(a.agent).toBe('copilot');
    expect(a.humanTouched).toBe(true);
  });

  it('never flags humanTouched for a fully agent-authored unit', () => {
    const a = attributeUnit({
      commits: [commit({ authorName: 'Copilot', authorEmail: 'copilot@github.com' })],
    });
    expect(a.kind).toBe('agent');
    expect(a.humanTouched).toBe(false);
  });
});

describe('parseMergeSubject', () => {
  it('parses a GitHub pull request merge subject', () => {
    expect(parseMergeSubject('Merge pull request #123 from acme/copilot/add-thing')).toEqual({
      prNumber: 123,
      branch: 'copilot/add-thing',
    });
  });
  it('parses a local branch merge subject', () => {
    expect(parseMergeSubject("Merge branch 'cursor/refactor' into main")).toEqual({
      prNumber: null,
      branch: 'cursor/refactor',
    });
  });
  it('returns nulls for a plain subject', () => {
    expect(parseMergeSubject('feat: something')).toEqual({ prNumber: null, branch: null });
  });
});
