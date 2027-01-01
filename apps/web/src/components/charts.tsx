'use client';

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
  ReferenceLine,
} from 'recharts';

interface BillPoint {
  label: string;
  period: string;
  agent: number;
  human: number;
  agentUnits: number;
  humanUnits: number;
}

interface SurvivalDatum {
  label: string;
  agent: number | null;
  human: number | null;
  agentN: number;
  humanN: number;
}

const tooltipStyle: React.CSSProperties = {
  background: 'var(--surface)',
  border: '1px solid var(--line)',
  borderRadius: 12,
  fontSize: 12,
  color: 'var(--ink)',
  boxShadow: 'var(--shadow-pop)',
  padding: '10px 12px',
  minWidth: 150,
};

function BillTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: BillPoint }> }) {
  if (!active || !payload || !payload.length) return null;
  const p = payload[0].payload;
  const total = p.agent + p.human;
  return (
    <div style={tooltipStyle}>
      <div className="mb-1 font-semibold">{p.label}</div>
      <div className="tnum space-y-0.5 text-ink-2">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm" style={{ background: 'var(--accent)' }} /> AI agents
          </span>
          <span>${p.agent.toLocaleString()} · {p.agentUnits} chg</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm" style={{ background: 'var(--human)' }} /> Humans
          </span>
          <span>${p.human.toLocaleString()} · {p.humanUnits} chg</span>
        </div>
        <div className="mt-1 flex justify-between gap-4 border-t border-line pt-1 font-semibold text-ink">
          <span>Total this cohort</span>
          <span>${total.toLocaleString()}</span>
        </div>
      </div>
      <div className="mt-1.5 max-w-[220px] text-[10px] leading-snug text-muted">
        Labour from changes merged in this month. Bars are cohort totals; the headline monthly bill divides the window total by its length.
      </div>
    </div>
  );
}

export function BillTrendChart({ data, height = 260 }: { data: BillPoint[]; height?: number }) {
  return (
    <div style={{ width: '100%', height }} className="relative">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -4, bottom: 0 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke="var(--line)" strokeOpacity={0.9} />
          <XAxis
            dataKey="label"
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: 'var(--line)' }}
            interval="preserveStartEnd"
            minTickGap={12}
          />
          <YAxis
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v: number) => `$${v >= 1000 ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : v}`}
            width={52}
          />
          <Tooltip content={<BillTooltip />} cursor={{ fill: 'var(--surface-2)' }} />
          <Bar dataKey="agent" stackId="bill" fill="var(--accent)" radius={[0, 0, 0, 0]} maxBarSize={26} isAnimationActive={false} />
          <Bar dataKey="human" stackId="bill" fill="var(--human)" radius={[3, 3, 0, 0]} maxBarSize={26} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function SurvivalTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ payload: SurvivalDatum }>;
  label?: string;
}) {
  if (!active || !payload || !payload.length) return null;
  const p = payload[0].payload as SurvivalDatum;
  return (
    <div style={tooltipStyle}>
      <div className="mb-1 font-semibold">Surviving at {label}</div>
      <div className="tnum space-y-0.5 text-ink-2">
        <div className="flex justify-between gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: 'var(--accent)' }} /> AI agents
          </span>
          <span>{p.agent === null ? 'Not matured' : `${p.agent.toFixed(1)}%`} {p.agent !== null ? `(n=${p.agentN})` : ''}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: 'var(--human)' }} /> Humans
          </span>
          <span>{p.human === null ? 'Not matured' : `${p.human.toFixed(1)}%`} {p.human !== null ? `(n=${p.humanN})` : ''}</span>
        </div>
      </div>
      <div className="mt-1.5 max-w-[210px] text-[10px] leading-snug text-muted">
        Share of lines added by these changes that still exist in HEAD, measured {label} after merge.
      </div>
    </div>
  );
}

export function SurvivalChart({
  data,
  height = 240,
  showHuman = true,
}: {
  data: SurvivalDatum[];
  height?: number;
  showHuman?: boolean;
}) {
  const agentData = data.filter((d) => d.agent !== null);
  const humanData = data.filter((d) => d.human !== null);
  const hasAgent = agentData.length > 0;
  const hasHuman = showHuman && humanData.length > 0;

  if (!hasAgent && !hasHuman) {
    return (
      <div className="flex h-40 items-center justify-center text-sm text-muted">
        Survival data has not matured yet for this cohort.
      </div>
    );
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        {hasAgent && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: 'var(--accent)' }} /> AI agents
          </span>
        )}
        {hasHuman && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: 'var(--human)' }} /> Humans
          </span>
        )}
      </div>
      <div style={{ width: '100%', height }} className="relative">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, left: -6, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="label" tick={{ fill: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={{ stroke: 'var(--line)' }} />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tick={{ fill: 'var(--muted)', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: number) => `${v}%`}
              width={46}
            />
            <ReferenceLine y={50} stroke="var(--line-strong)" strokeDasharray="3 3" />
            <Tooltip content={<SurvivalTooltip />} cursor={{ stroke: 'var(--line-strong)', strokeDasharray: '3 3' }} />
            {hasHuman && (
              <Line
                type="monotone"
                dataKey="human"
                stroke="var(--human)"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={{ r: 3, fill: 'var(--human)', strokeWidth: 0 }}
                activeDot={{ r: 4 }}
                connectNulls
                isAnimationActive={false}
              />
            )}
            {hasAgent && (
              <Line
                type="monotone"
                dataKey="agent"
                stroke="var(--accent)"
                strokeWidth={2.4}
                dot={{ r: 3.5, fill: 'var(--accent)', strokeWidth: 0 }}
                activeDot={{ r: 5 }}
                connectNulls
                isAnimationActive={false}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function ReworkTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: { label: string; rework: number } }> }) {
  if (!active || !payload || !payload.length) return null;
  const p = payload[0].payload;
  return (
    <div style={tooltipStyle}>
      <div className="mb-0.5 font-semibold">{p.label}</div>
      <div className="tnum text-ink-2">{p.rework.toFixed(1)}% of lines reworked within 30 days</div>
    </div>
  );
}

export function ReworkBars({ data, height = 220 }: { data: Array<{ label: string; rework: number }>; height?: number }) {
  return (
    <div style={{ width: '100%', height }} className="relative">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 28, left: 8, bottom: 4 }}>
          <CartesianGrid horizontal={false} stroke="var(--line)" />
          <XAxis type="number" domain={[0, 100]} tick={{ fill: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${v}%`} />
          <YAxis type="category" dataKey="label" width={96} tick={{ fill: 'var(--ink-2)', fontSize: 12 }} tickLine={false} axisLine={false} />
          <Tooltip content={<ReworkTooltip />} cursor={{ fill: 'var(--surface-2)' }} />
          <Bar dataKey="rework" fill="var(--accent)" radius={[0, 4, 4, 0]} maxBarSize={18} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
