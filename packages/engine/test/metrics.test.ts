import { describe, expect, it } from 'vitest';
import { cyclomaticComplexity } from '../src/complexity.js';
import { duplicationOf, tokenize } from '../src/duplication.js';
import { scanAddedLines } from '../src/hygiene.js';
import { classifyCommitMessage } from '../src/analysis.js';

describe('cyclomatic complexity', () => {
  it('counts decisions in a JS function', () => {
    const src = 'function f(a) { if (a) { return a && a.b ? 1 : 2; } return 0; }';
    // 1 + if + && + ternary = 4
    expect(cyclomaticComplexity(src, 'typescript')).toBe(4);
  });
  it('ignores keywords inside comments and strings', () => {
    const src = '// if (x) {}\nconst s = "if for while";\nexport const x = 1;';
    expect(cyclomaticComplexity(src, 'typescript')).toBe(1);
  });
  it('counts Python decision keywords', () => {
    const src = 'def f(x):\n    if x:\n        return 1\n    elif y:\n        return 2\n    return 3\n';
    // 1 + if + elif = 3
    expect(cyclomaticComplexity(src, 'python')).toBe(3);
  });
});

describe('duplication', () => {
  const block = (tag: string) =>
    Array.from({ length: 40 }, (_, i) => `function ${tag}${i}(value) { return value + ${i}; }`).join('\n');

  it('detects copied blocks across files', () => {
    const r = duplicationOf([
      { path: 'a.ts', content: block('alpha') },
      { path: 'b.ts', content: block('alpha') },
    ]);
    expect(r.pct).not.toBeNull();
    // the first occurrence is the original; the second file is fully counted as duplicate
    expect(r.pct!).toBeCloseTo(50, 0);
  });

  it('reports near-zero duplication for structurally distinct code', () => {
    const other = Array.from({ length: 40 }, (_, i) => `class Widget${i} { #v = ${i}; get v() { return this.#v; } }`).join('\n');
    const r = duplicationOf([
      { path: 'a.ts', content: block('alpha') },
      { path: 'b.ts', content: other },
    ]);
    expect(r.pct!).toBeLessThan(10);
  });

  it('returns null for tiny inputs', () => {
    expect(duplicationOf([{ path: 'a.ts', content: 'const a = 1;' }]).pct).toBeNull();
  });

  it('tokenizes identifiers, numbers and operators', () => {
    expect(tokenize('const x = 42;')).toEqual(['const', 'x', '=', '42', ';']);
  });
});

describe('hygiene rules', () => {
  it('flags the expected rules with the expected weights', () => {
    const findings = scanAddedLines([
      { file: 'src/a.ts', line: 1, content: 'console.log("debug");' },
      { file: 'src/a.ts', line: 2, content: 'debugger;' },
      { file: 'src/a.ts', line: 3, content: 'const password = "hunter2secret";' },
      { file: 'src/a.ts', line: 4, content: 'const anyValue: any = 1;' },
      { file: 'src/a.ts', line: 5, content: '// TODO: clean up' },
    ]);
    const ids = findings.map((f) => f.ruleId).sort();
    expect(ids).toEqual(['console-log', 'debugger', 'explicit-any', 'hardcoded-secret', 'todo']);
    expect(findings.find((f) => f.ruleId === 'hardcoded-secret')!.weight).toBe(5);
  });

  it('ignores test files', () => {
    const findings = scanAddedLines([{ file: 'tests/app.test.ts', line: 1, content: 'console.log("ok");' }]);
    expect(findings).toEqual([]);
  });

  it('does not flag env-based secrets', () => {
    const findings = scanAddedLines([
      { file: 'src/a.ts', line: 1, content: 'const password = process.env.PASSWORD;' },
    ]);
    expect(findings).toEqual([]);
  });
});

describe('commit classification', () => {
  it('classifies conventional commits', () => {
    expect(classifyCommitMessage('fix(api): handle timeout', '')).toBe('fix');
    expect(classifyCommitMessage('refactor: simplify parser', '')).toBe('refactor');
    expect(classifyCommitMessage('style: format', '')).toBe('style');
    expect(classifyCommitMessage('feat: add thing', '')).toBe('other');
    expect(classifyCommitMessage('Revert "feat: add thing"', 'This reverts commit abcdef1234567.')).toBe('revert');
  });
});
