import type { AddedLine } from './git.js';
import type { Finding } from './types.js';
import { isTestFile, isVendorOrGenerated, languageOf } from './language.js';

interface Rule {
  id: string;
  weight: number;
  message: string;
  langs?: string[];
  test: (line: string, lang: string) => boolean;
}

const TS_LIKE = new Set(['typescript', 'javascript', 'vue', 'svelte']);

export const HYGIENE_RULES: Rule[] = [
  {
    id: 'hardcoded-secret', weight: 5, message: 'Hardcoded credential pattern',
    test: (l) => /(password|passwd|secret|api[_-]?key|access[_-]?token|private[_-]?key)\s*[:=]\s*['"][^'"\s]{6,}['"]/i.test(l) && !/process\.env|os\.environ|getenv|example|placeholder|dummy|changeme/i.test(l),
  },
  { id: 'debugger', weight: 3, message: 'debugger statement', langs: ['javascript', 'typescript'], test: (l) => /\bdebugger\b/.test(l) },
  { id: 'empty-catch', weight: 3, message: 'Empty catch block', test: (l) => /catch\s*(\([^)]*\))?\s*\{\s*\}/.test(l) },
  { id: 'bare-except', weight: 3, message: 'Bare except swallows all errors', langs: ['python'], test: (l) => /^\s*except\s*:/.test(l) },
  { id: 'eval', weight: 3, message: 'Dynamic eval', test: (l) => /\beval\s*\(/.test(l) },
  { id: 'ts-ignore', weight: 2, message: 'Type checking suppressed', langs: ['typescript', 'javascript'], test: (l) => /@ts-(ignore|nocheck)/.test(l) },
  { id: 'console-log', weight: 1, message: 'console.log / console.debug left in code', langs: ['javascript', 'typescript', 'vue', 'svelte'], test: (l) => /\bconsole\.(log|debug)\(/.test(l) },
  { id: 'todo', weight: 1, message: 'TODO / FIXME marker', test: (l) => /\b(TODO|FIXME|HACK|XXX)\b/.test(l) },
  { id: 'explicit-any', weight: 1, message: 'Explicit any type', langs: ['typescript'], test: (l) => /:\s*any\b|\bas\s+any\b|<any>/.test(l) },
];

export function scanAddedLines(lines: AddedLine[]): Finding[] {
  const findings: Finding[] = [];
  for (const al of lines) {
    if (isTestFile(al.file) || isVendorOrGenerated(al.file)) continue;
    const lang = languageOf(al.file);
    for (const rule of HYGIENE_RULES) {
      if (rule.langs && !rule.langs.includes(lang)) continue;
      if (rule.id === 'console-log' && !TS_LIKE.has(lang)) continue;
      if (rule.test(al.content, lang)) {
        findings.push({
          ruleId: rule.id,
          weight: rule.weight,
          file: al.file,
          line: al.line,
          excerpt: al.content.trim().slice(0, 160),
          message: rule.message,
        });
      }
    }
  }
  return findings;
}
