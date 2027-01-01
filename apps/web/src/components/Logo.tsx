import Link from 'next/link';
import { clsx } from 'clsx';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={clsx('h-6 w-6 shrink-0', className)} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="var(--accent)" />
      <path d="M7 10h11M7 16h18M7 22h11" stroke="var(--accent-ink)" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ href = '/', className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={clsx('inline-flex items-center gap-2.5 text-ink', className)} aria-label="MergeBill home">
      <LogoMark />
      <span className="text-[15px] font-semibold tracking-tight">MergeBill</span>
    </Link>
  );
}
