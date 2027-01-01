'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { clsx } from 'clsx';
import { ArrowDown, ArrowUp, ArrowUpDown, RotateCcw, Search, X } from 'lucide-react';
import { AttributionBadge, MrsBadge } from './Badges';
import { money, pct, shortDate } from '@/lib/format';

export interface PrRow {
  sha: string;
  repoSlug: string;
  repoName: string;
  title: string;
  prNumber: number | null;
  kind: 'agent' | 'human' | 'unknown';
  agentLabel: string | null;
  confidence: string;
  added: number;
  deleted: number;
  files: number;
  mergedAt: string;
  rework30: number | null;
  reverted: boolean | null;
  mrs: number | null;
  billMid: number | null;
}

type SortKey = 'title' | 'repo' | 'author' | 'added' | 'rework' | 'mrs' | 'bill' | 'mergedAt';

const COLS: Array<{ key: SortKey; label: string; align: 'left' | 'right'; className?: string }> = [
  { key: 'title', label: 'Change', align: 'left' },
  { key: 'repo', label: 'Repository', align: 'left' },
  { key: 'author', label: 'Author', align: 'left' },
  { key: 'added', label: 'Lines', align: 'right' },
  { key: 'rework', label: '30d rework', align: 'right' },
  { key: 'mergedAt', label: 'Merged', align: 'right' },
  { key: 'mrs', label: 'MRS', align: 'right' },
  { key: 'bill', label: 'Bill', align: 'right' },
];

function valueFor(row: PrRow, key: SortKey): number | string | null {
  switch (key) {
    case 'title': return row.title.toLowerCase();
    case 'repo': return row.repoName;
    case 'author': return (row.agentLabel ?? 'Human').toLowerCase();
    case 'added': return row.added;
    case 'rework': return row.rework30;
    case 'mrs': return row.mrs;
    case 'bill': return row.billMid;
    case 'mergedAt': return row.mergedAt;
  }
}

export function PrTable({ rows, showRepo = true, pageSize = 20 }: { rows: PrRow[]; showRepo?: boolean; pageSize?: number }) {
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<'all' | 'agent' | 'human' | 'reverted'>('all');
  const [sortKey, setSortKey] = useState<SortKey>(showRepo ? 'mrs' : 'mrs');
  const [dir, setDir] = useState<'asc' | 'desc'>('desc');
  const [limit, setLimit] = useState(pageSize);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = rows.filter((r) => {
      if (kind === 'agent' && r.kind !== 'agent') return false;
      if (kind === 'human' && r.kind !== 'human') return false;
      if (kind === 'reverted' && !r.reverted) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.sha.startsWith(q) ||
        r.repoName.toLowerCase().includes(q) ||
        (r.agentLabel ?? 'human').toLowerCase().includes(q) ||
        (r.prNumber !== null && `#${r.prNumber}`.includes(q))
      );
    });
    const mul = dir === 'asc' ? 1 : -1;
    list = [...list].sort((a, b) => {
      const va = valueFor(a, sortKey);
      const vb = valueFor(b, sortKey);
      if (va === null && vb === null) return 0;
      if (va === null) return 1;
      if (vb === null) return -1;
      if (typeof va === 'string' && typeof vb === 'string') return va.localeCompare(vb) * mul;
      return ((va as number) - (vb as number)) * mul;
    });
    return list;
  }, [rows, query, kind, sortKey, dir]);

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setDir(key === 'title' || key === 'repo' || key === 'author' ? 'asc' : 'desc');
    }
    setLimit(pageSize);
  }

  const visible = filtered.slice(0, limit);
  const cols = COLS.filter((c) => showRepo || c.key !== 'repo');
  const agentCount = rows.filter((r) => r.kind === 'agent').length;
  const revertedCount = rows.filter((r) => r.reverted).length;

  return (
    <div>
      <div className="flex flex-col gap-3 px-4 pb-3 pt-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(pageSize);
            }}
            placeholder="Search title, SHA, agent, PR #"
            aria-label="Search changes"
            className="h-8 w-full rounded-lg border border-line bg-surface pl-8 pr-7 text-[13px] text-ink placeholder:text-muted focus:border-accent focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter changes">
          {(
            [
              { key: 'all', label: `All ${rows.length}` },
              { key: 'agent', label: `Agents ${agentCount}` },
              { key: 'human', label: `Humans ${rows.length - agentCount}` },
              { key: 'reverted', label: `Reverted ${revertedCount}` },
            ] as const
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => {
                setKind(f.key);
                setLimit(pageSize);
              }}
              aria-pressed={kind === f.key}
              className={clsx(
                'tnum h-7 rounded-full border px-2.5 text-[11.5px] font-medium transition-colors',
                kind === f.key
                  ? 'border-accent/30 bg-accent-soft text-accent'
                  : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto border-t border-line">
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="bg-surface-2 text-left">
              {cols.map((c) => {
                const active = sortKey === c.key;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}
                    className={clsx('px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted first:pl-5 last:pr-5', c.align === 'right' ? 'text-right' : 'text-left')}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(c.key)}
                      className={clsx('inline-flex items-center gap-1 uppercase tracking-wider transition-colors hover:text-ink', active && 'text-ink')}
                    >
                      {c.label}
                      {active ? dir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" /> : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {visible.map((r) => (
              <tr key={`${r.repoSlug}-${r.sha}`} className="group hover:bg-surface-2/60">
                <td className="max-w-[340px] py-2.5 pl-5 pr-3">
                  <Link href={`/dashboard/repos/${r.repoSlug}/changes/${r.sha}`} className="block truncate font-medium text-ink hover:text-accent">
                    {r.title || r.sha.slice(0, 7)}
                  </Link>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted">
                    <span className="font-mono">{r.sha.slice(0, 7)}</span>
                    {r.prNumber ? <span>PR #{r.prNumber}</span> : null}
                    <span>{r.files} file{r.files === 1 ? '' : 's'}</span>
                    {r.reverted ? (
                      <span className="inline-flex items-center gap-0.5 font-medium text-bad">
                        <RotateCcw className="h-3 w-3" /> reverted
                      </span>
                    ) : null}
                  </div>
                </td>
                {showRepo && <td className="px-3 py-2.5 text-ink-2">{r.repoName}</td>}
                <td className="px-3 py-2.5">
                  <AttributionBadge unit={{ attribution: { kind: r.kind, agentLabel: r.agentLabel, confidence: r.confidence } }} size="xs" />
                </td>
                <td className="tnum px-3 py-2.5 text-right text-ink-2">
                  <span className="text-good">+{r.added}</span> <span className="text-bad">−{r.deleted}</span>
                </td>
                <td className="tnum px-3 py-2.5 text-right text-ink-2">{pct(r.rework30)}</td>
                <td className="tnum px-3 py-2.5 text-right text-muted">{shortDate(r.mergedAt)}</td>
                <td className="px-3 py-2.5 text-right">
                  <MrsBadge value={r.mrs} showBand={false} />
                </td>
                <td className="tnum py-2.5 pl-3 pr-5 text-right font-medium text-ink">{money(r.billMid)}</td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={cols.length} className="px-5 py-10 text-center text-sm text-muted">
                  No changes match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3 text-xs text-muted">
        <span className="tnum">
          Showing {visible.length} of {filtered.length} changes{filtered.length !== rows.length ? ` (filtered from ${rows.length})` : ''}
        </span>
        {limit < filtered.length ? (
          <button
            type="button"
            onClick={() => setLimit((l) => l + pageSize)}
            className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-2 hover:border-line-strong hover:text-ink"
          >
            Show {Math.min(pageSize, filtered.length - limit)} more
          </button>
        ) : null}
      </div>
    </div>
  );
}
