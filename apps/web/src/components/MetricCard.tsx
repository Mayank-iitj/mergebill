import { clsx } from 'clsx';
import { InfoTip } from './InfoTip';

export function MetricCard({
  label,
  value,
  sub,
  info,
  align = 'left',
  spark,
  delta,
  deltaTone = 'neutral',
  className,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  info?: React.ReactNode;
  align?: 'left' | 'right' | 'center';
  spark?: React.ReactNode;
  delta?: React.ReactNode;
  deltaTone?: 'neutral' | 'good' | 'bad';
  className?: string;
}) {
  return (
    <div className={clsx('card flex flex-col justify-between gap-3 p-4 sm:p-5', className)}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="kicker">{label}</span>
          {info ? (
            <InfoTip label={`How ${label} is calculated`} align={align}>
              {info}
            </InfoTip>
          ) : null}
        </div>
        {spark ? <div className="shrink-0 opacity-90">{spark}</div> : null}
      </div>
      <div>
        <div className="tnum text-2xl font-semibold tracking-tight text-ink sm:text-[28px] sm:leading-8">{value}</div>
        {(sub || delta) && (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
            {sub ? <span>{sub}</span> : null}
            {delta ? (
              <span
                className={clsx(
                  'tnum font-medium',
                  deltaTone === 'good' && 'text-good',
                  deltaTone === 'bad' && 'text-bad',
                  deltaTone === 'neutral' && 'text-ink-2',
                )}
              >
                {delta}
              </span>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
