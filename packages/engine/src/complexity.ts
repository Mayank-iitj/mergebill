/** Deterministic cyclomatic complexity: 1 + decision points. Comments and string literals are stripped first. */

function stripNoise(source: string, lang: string): string {
  let s = source;
  s = s.replace(/\/\*[\s\S]*?\*\//g, ' ');
  if (lang === 'python' || lang === 'ruby' || lang === 'shell') {
    s = s.replace(/#[^\n]*/g, ' ');
    s = s.replace(/'''[\s\S]*?'''/g, '""').replace(/"""[\s\S]*?"""/g, '""');
    s = s.replace(/'(?:\\.|[^'\\])*'/g, "''").replace(/"(?:\\.|[^"\\])*"/g, '""');
  } else {
    s = s.replace(/(^|[^:])\/\/[^\n]*/g, '$1 ');
    s = s.replace(/`(?:\\.|[^`\\])*`/g, '``');
    s = s.replace(/'(?:\\.|[^'\\])*'/g, "''").replace(/"(?:\\.|[^"\\])*"/g, '""');
  }
  return s;
}

export function cyclomaticComplexity(source: string, lang: string): number {
  const s = stripNoise(source, lang);
  let decisions = 0;
  const count = (re: RegExp) => {
    const m = s.match(re);
    if (m) decisions += m.length;
  };
  if (lang === 'python' || lang === 'ruby') {
    count(/\b(if|elif|for|while|except|and|or|case)\b/g);
  } else {
    count(/\b(if|for|while|case|catch)\b/g);
    count(/&&|\|\|/g);
    count(/\?(?![.?])/g);
    if (lang === 'rust') count(/\bmatch\b/g);
  }
  return 1 + decisions;
}

export function lineCount(source: string): number {
  if (!source) return 0;
  return source.split('\n').length;
}
