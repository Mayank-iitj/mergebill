import type { HorizonKey } from '@mergebill/engine';

export function pct(x: number | null | undefined, digits = 1): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return '—';
  return `${(x * 100).toFixed(digits)}%`;
}

export function money(x: number | null | undefined): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return '—';
  return `$${Math.round(x).toLocaleString('en-US')}`;
}

export function int(x: number | null | undefined): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return '—';
  return Math.round(x).toLocaleString('en-US');
}

export function num(x: number | null | undefined, digits = 1): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return '—';
  return x.toFixed(digits);
}

export function horizonLabel(h: HorizonKey): string {
  return h.replace('d', ' days');
}

export function engineerDays(mid: number, hourlyRate: number): number {
  return mid / (hourlyRate * 8);
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function riskBand(mrs: number | null): 'low' | 'moderate' | 'high' | 'critical' | 'none' {
  if (mrs === null) return 'none';
  if (mrs >= 75) return 'critical';
  if (mrs >= 55) return 'high';
  if (mrs >= 35) return 'moderate';
  return 'low';
}

/** Fixed-width table rendering with ANSI applied after padding. */
export interface Column<T> {
  header: string;
  align?: 'left' | 'right';
  width?: number;
  value: (row: T) => string;
  color?: (row: T) => ((s: string) => string) | null;
}

export function renderTable<T>(rows: T[], cols: Column<T>[], indent = '  '): string {
  const widths = cols.map((c) => Math.max(c.header.length, ...rows.map((r) => c.value(r).length), 1));
  const line = (cells: string[], colorizers: (((s: string) => string) | null)[]) =>
    indent +
    cells
      .map((cell, i) => {
        const w = widths[i];
        const padded = cols[i].align === 'right' ? cell.padStart(w) : cell.padEnd(w);
        const color = colorizers[i];
        return color ? color(padded) : padded;
      })
      .join('  ')
      .trimEnd();
  const out: string[] = [];
  out.push(line(cols.map((c) => c.header), cols.map(() => (s: string) => s)));
  for (const r of rows) {
    out.push(
      line(
        cols.map((c) => c.value(r)),
        cols.map((c) => (c.color ? c.color(r) : null)),
      ),
    );
  }
  return out.join('\n');
}
