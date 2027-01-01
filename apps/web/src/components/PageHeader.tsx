export function PageHeader({
  kicker,
  title,
  description,
  actions,
}: {
  kicker?: string;
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="display text-[28px] text-ink sm:text-[34px]">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-muted">{description}</p> : null}
        {kicker ? <div className="tnum mt-2 text-[12px] text-muted">{kicker}</div> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function SectionHeading({
  title,
  hint,
  action,
}: {
  title: string;
  hint?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-3.5 flex items-end justify-between gap-3">
      <div>
        <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-ink">{title}</h2>
        {hint ? <p className="mt-1 max-w-3xl text-[12px] leading-relaxed text-muted">{hint}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function LegendChip({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
      <span className="h-2 w-2 rounded-sm" style={{ background: color }} /> {children}
    </span>
  );
}
