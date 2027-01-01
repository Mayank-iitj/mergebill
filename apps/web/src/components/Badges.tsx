import { clsx } from 'clsx';
import { Bot, User, RotateCcw, GitMerge } from 'lucide-react';
import { bandClass, bandLabel, riskBand, shortDate } from '@/lib/format';

interface AttributionLike {
  kind: string;
  agentLabel: string | null;
  confidence: string;
  evidence?: Array<{ rule: string; detail: string }>;
}

export function AttributionBadge({ unit, size = 'sm' }: { unit: { attribution: AttributionLike }; size?: 'sm' | 'xs' }) {
  const a = unit.attribution;
  const isAgent = a.kind === 'agent';
  const label = isAgent ? a.agentLabel ?? 'AI agent' : 'Human';
  const tip = `${isAgent ? 'Agent' : 'Human'} attribution · ${a.confidence} confidence${(a.evidence ?? []).length ? ` · ${(a.evidence ?? []).map((e) => `${e.rule}: ${e.detail}`).join(' · ')}` : ''}`;
  return (
    <span
      title={tip}
      className={clsx(
        'inline-flex max-w-full items-center gap-1 rounded-full border font-medium',
        size === 'xs' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]',
        isAgent ? 'border-accent/20 bg-accent-soft text-accent' : 'border-line bg-surface-2 text-muted',
      )}
    >
      {isAgent ? <Bot className="h-3 w-3 shrink-0" /> : <User className="h-3 w-3 shrink-0" />}
      <span className="truncate">{label}</span>
    </span>
  );
}

export function MrsBadge({ value, showBand = true, className }: { value: number | null; showBand?: boolean; className?: string }) {
  const band = riskBand(value);
  return (
    <span
      title={value === null ? 'MRS matures once 30-day line survival is observable' : `Maintenance Risk Score ${value.toFixed(1)} / 100 · ${bandLabel(band)} risk`}
      className={clsx('tnum inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold', bandClass[band], className)}
    >
      {value === null ? '—' : value.toFixed(1)}
      {showBand && <span className="font-medium opacity-80">{bandLabel(band)}</span>}
    </span>
  );
}

export function RevertedPill({ revertedAt }: { revertedAt: string | null }) {
  if (!revertedAt) return null;
  return (
    <span
      title={`A first-parent commit reverted this change on ${shortDate(revertedAt)}`}
      className="inline-flex items-center gap-1 rounded-full border border-bad/20 bg-bad-soft px-2 py-0.5 text-[11px] font-medium text-bad"
    >
      <RotateCcw className="h-3 w-3" /> Reverted
    </span>
  );
}

export function MergeStylePill({ style }: { style: string }) {
  const map: Record<string, string> = { merge: 'Merge commit', 'squash-or-direct': 'Squash or direct' };
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-muted">
      <GitMerge className="h-3 w-3" /> {map[style] ?? style}
    </span>
  );
}

export function ConfidencePill({ confidence, evidence }: { confidence: string; evidence: string[] }) {
  const colors: Record<string, string> = {
    high: 'text-good bg-good-soft border-good/20',
    medium: 'text-warn bg-warn-soft border-warn/20',
    low: 'text-muted bg-surface-2 border-line',
  };
  return (
    <span
      title={evidence.join('; ')}
      className={clsx('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize', colors[confidence] ?? colors.low)}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" /> {confidence} confidence
    </span>
  );
}
