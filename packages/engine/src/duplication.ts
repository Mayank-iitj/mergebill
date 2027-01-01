/** Token-shingle duplication detector. No dependencies, fully deterministic. */

const WINDOW = 25;
const MIN_TOKENS = 60;

export function tokenize(source: string): string[] {
  const cleaned = source
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ')
    .replace(/#[^\n]*/g, ' ');
  // Literal tokens: exact-token shingles detect copied blocks (type-1 clones).
  return cleaned.match(/[A-Za-z_$][\w$]*|\d+(?:\.\d+)?|[^\s\w]/g) ?? [];
}

export interface DupResult {
  pct: number | null;
  totalTokens: number;
  duplicateTokens: number;
}

export function duplicationOf(files: { path: string; content: string }[]): DupResult {
  const streams: string[][] = [];
  let total = 0;
  for (const f of files) {
    const t = tokenize(f.content);
    if (t.length < WINDOW) continue;
    streams.push(t);
    total += t.length;
  }
  if (total < MIN_TOKENS) return { pct: null, totalTokens: total, duplicateTokens: 0 };

  const index = new Map<string, number[]>();
  let offset = 0;
  for (const stream of streams) {
    for (let i = 0; i + WINDOW <= stream.length; i++) {
      const key = stream.slice(i, i + WINDOW).join(' ');
      let arr = index.get(key);
      if (!arr) {
        arr = [];
        index.set(key, arr);
      }
      arr.push(offset + i);
    }
    offset += stream.length;
  }

  const covered = new Uint8Array(total);
  for (const starts of index.values()) {
    if (starts.length < 2) continue;
    for (let k = 1; k < starts.length; k++) {
      const s = starts[k];
      for (let j = 0; j < WINDOW; j++) covered[s + j] = 1;
    }
  }
  let dup = 0;
  for (let i = 0; i < total; i++) dup += covered[i];
  return { pct: total ? (dup / total) * 100 : null, totalTokens: total, duplicateTokens: dup };
}
