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

export type RiskBand = 'low' | 'moderate' | 'high' | 'critical' | 'none';

export function riskBand(mrs: number | null): RiskBand {
  if (mrs === null) return 'none';
  if (mrs >= 75) return 'critical';
  if (mrs >= 55) return 'high';
  if (mrs >= 35) return 'moderate';
  return 'low';
}

export function bandLabel(band: RiskBand): string {
  switch (band) {
    case 'low': return 'Low';
    case 'moderate': return 'Moderate';
    case 'high': return 'High';
    case 'critical': return 'Critical';
    default: return 'Maturing';
  }
}

export const bandClass: Record<RiskBand, string> = {
  low: 'text-good bg-good-soft border-good/20',
  moderate: 'text-warn bg-warn-soft border-warn/20',
  high: 'text-bad bg-bad-soft border-bad/20',
  critical: 'text-bad bg-bad-soft border-bad/30',
  none: 'text-muted bg-surface-2 border-line',
};

export const bandText: Record<RiskBand, string> = {
  low: 'text-good',
  moderate: 'text-warn',
  high: 'text-bad',
  critical: 'text-bad',
  none: 'text-muted',
};

export function shortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

export function monthLabel(period: string): string {
  const [y, m] = period.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
}

export function horizonLabel(h: string): string {
  return h.replace('d', '-day');
}

export function horizonDays(h: string): string {
  return h.replace('d', ' days');
}

export function engineerDays(mid: number, hourlyRate: number): number {
  return mid / (hourlyRate * 8);
}

export function confidenceLabel(c: string): string {
  if (c === 'high') return 'High confidence';
  if (c === 'medium') return 'Medium confidence';
  return 'Low confidence';
}

export function titleCase(s: string): string {
  return s.replace(/(^|[\s-])(\w)/g, (m, a, b) => `${a}${b.toUpperCase()}`).replace(/-/g, ' ');
}

export function pluralize(n: number, word: string): string {
  return `${int(n)} ${word}${Math.round(n) === 1 ? '' : 's'}`;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}
