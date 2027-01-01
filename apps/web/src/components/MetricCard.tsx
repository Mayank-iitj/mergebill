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
    <div className={clsx('card card-hover group relative flex flex-col p-4 sm:p-5', className)}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-h-[34px] items-start gap-1.5">
          <span className="text-[12px] font-medium leading-snug text-muted">{label}</span>
          {info ? (
            <InfoTip label={`How ${label} is calculated`} align={align}>
              {info}
            </InfoTip>
          ) : null}
        </div>
        {spark ? <div className="shrink-0 opacity-80 transition-opacity duration-200 group-hover:opacity-100">{spark}</div> : null}
      </div>
      <div className="mt-4">
        <div className="tnum text-[26px] font-semibold leading-none tracking-[-0.03em] text-ink sm:text-[32px]">{value}</div>
        {(sub || delta) && (
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] leading-snug text-muted">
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
