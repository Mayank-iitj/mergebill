import { clsx } from 'clsx';

export function InfoTip({ label, children, align = 'left', className }: { label?: string; children: React.ReactNode; align?: 'left' | 'right' | 'center'; className?: string }) {
  return (
    <span className={clsx('group/tip relative inline-flex align-middle', className)}>
      <button
        type="button"
        aria-label={label ?? 'How is this calculated?'}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-line bg-surface-2 text-[10px] font-semibold leading-none text-muted transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent"
      >
        ?
      </button>
      <span
        role="tooltip"
        className={clsx(
          'pointer-events-none invisible absolute top-full z-40 mt-2 w-64 rounded-xl border border-line bg-surface p-3.5 text-left text-xs font-normal leading-relaxed text-ink-2 opacity-0 shadow-[var(--shadow-pop)] transition-opacity duration-100 group-hover/tip:visible group-hover/tip:opacity-100 group-focus-within/tip:visible group-focus-within/tip:opacity-100',
          align === 'left' && 'left-0',
          align === 'right' && 'right-0',
          align === 'center' && 'left-1/2 -translate-x-1/2',
        )}
      >
        {children}
      </span>
    </span>
  );
}
