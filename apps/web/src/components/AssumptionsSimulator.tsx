'use client';

import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { money, num } from '@/lib/format';

export function AssumptionsSimulator({
  defaultRate,
  defaultMinutes,
  reworkLines,
  revertLines,
  windowMonths,
}: {
  defaultRate: number;
  defaultMinutes: number;
  reworkLines: number;
  revertLines: number;
  /** Effective window length in months: window lines are divided by this to get a monthly run rate. */
  windowMonths: number;
}) {
  const [rate, setRate] = useState(defaultRate);
  const [minutes, setMinutes] = useState(defaultMinutes);

  const out = useMemo(() => {
    const billed = reworkLines + revertLines;
    const linesPerMonth = billed / windowMonths;
    const mid = (linesPerMonth * minutes * rate) / 60;
    const baseline = (linesPerMonth * defaultMinutes * defaultRate) / 60;
    return {
      billed,
      linesPerMonth,
      mid,
      low: mid * 0.75,
      high: mid * 1.5,
      baseline,
      delta: baseline > 0 ? (mid / baseline - 1) * 100 : 0,
      engineerDays: (linesPerMonth * minutes) / 60 / 8,
      annual: mid * 12,
    };
  }, [rate, minutes, reworkLines, revertLines, defaultRate, defaultMinutes, windowMonths]);

  const dirty = rate !== defaultRate || minutes !== defaultMinutes;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-6">
        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor="rate" className="text-sm font-medium text-ink">
              Loaded hourly engineering cost
            </label>
            <span className="tnum text-sm font-semibold text-ink">${rate}/h</span>
          </div>
          <input
            id="rate"
            type="range"
            min={30}
            max={300}
            step={5}
            value={rate}
            onChange={(e) => setRate(Number(e.target.value))}
            className="mt-2 w-full accent-[var(--accent)]"
          />
          <div className="mt-1 flex justify-between text-[11px] text-muted">
            <span>$30</span>
            <span>$300</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">Fully loaded cost: salary, benefits, tooling, and overhead per engineer-hour.</p>
        </div>

        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor="minutes" className="text-sm font-medium text-ink">
              Minutes to rework one line
            </label>
            <span className="tnum text-sm font-semibold text-ink">{minutes} min</span>
          </div>
          <input
            id="minutes"
            type="range"
            min={1}
            max={20}
            step={1}
            value={minutes}
            onChange={(e) => setMinutes(Number(e.target.value))}
            className="mt-2 w-full accent-[var(--accent)]"
          />
          <div className="mt-1 flex justify-between text-[11px] text-muted">
            <span>1 min</span>
            <span>20 min</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            Time to understand, edit, and re-review a line that did not survive: reading the surrounding code, deciding on a fix, applying it, and re-running review. 4 minutes is the conservative default; the high estimate assumes 1.5× this value.
          </p>
        </div>

        <div className="rounded-lg border border-line bg-surface-2/60 p-3.5 text-xs leading-relaxed text-muted">
          <span className="font-medium text-ink-2">Billed lines in this workspace:</span>{' '}
          <span className="tnum">{num(reworkLines, 1)}</span> lines reworked within 30 days + <span className="tnum">{num(revertLines, 0)}</span> lines from reverted changes ={' '}
          <span className="tnum font-semibold text-ink-2">{num(out.billed, 1)}</span> lines over the {num(windowMonths, 2)}-month window ={' '}
          <span className="tnum font-semibold text-ink-2">{num(out.linesPerMonth, 1)}</span> billed lines per month. Changing assumptions re-prices the same measured lines; it never changes the measurements.
        </div>

        {dirty ? (
          <button
            type="button"
            onClick={() => {
              setRate(defaultRate);
              setMinutes(defaultMinutes);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-2 hover:border-line-strong hover:text-ink"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset to workspace defaults (${defaultRate}/h, {defaultMinutes} min)
          </button>
        ) : null}
      </div>

      <div className="rounded-xl border border-line bg-surface-2/50 p-5">
        <div className="kicker">Simulated maintenance bill</div>
        <div className="tnum mt-2 text-4xl font-semibold tracking-tight text-ink">{money(out.mid)}</div>
        <div className="mt-1 text-xs text-muted">per month · range {money(out.low)} – {money(out.high)}</div>

        {dirty ? (
          <div className="tnum mt-2 text-xs font-medium text-ink-2">
            {out.delta >= 0 ? '+' : ''}
            {out.delta.toFixed(1)}% vs workspace assumptions ({money(out.baseline)}/mo)
          </div>
        ) : (
          <div className="mt-2 text-xs text-muted">Matches the workspace bill for matured changes.</div>
        )}

        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4 text-sm">
          <div>
            <dt className="kicker">Annualized</dt>
            <dd className="tnum mt-1 text-lg font-semibold text-ink">{money(out.annual)}</dd>
          </div>
          <div>
            <dt className="kicker">Engineer-days / month</dt>
            <dd className="tnum mt-1 text-lg font-semibold text-ink">{num(out.engineerDays, 1)}</dd>
          </div>
        </dl>

        <div className="mt-5 rounded-lg border border-line bg-surface p-3.5 font-mono text-[11.5px] leading-relaxed text-ink-2">
          <div className="text-muted">// average monthly bill over {num(windowMonths, 2)} months</div>
          {num(out.billed, 1)} lines ÷ {num(windowMonths, 2)} = {num(out.linesPerMonth, 1)} lines/month
          <br />
          {num(out.linesPerMonth, 1)} × {minutes} min ÷ 60 × ${rate}/h
          <div className="mt-1 font-semibold text-ink">= {money(out.mid)}</div>
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-muted">
          Engineer-days = lines per month × minutes ÷ 60 ÷ 8. The worker-hour total is independent of the hourly rate.
        </p>
      </div>
    </div>
  );
}
