import Link from 'next/link';
import { Logo } from '@/components/Logo';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-6 text-center">
      <Logo />
      <div className="mt-8 font-mono text-xs text-muted">404</div>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">That page is not in the ledger.</h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
        The page may have moved, or the repository, change, or agent you were looking for is not part of this workspace.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link href="/dashboard" className="inline-flex h-10 items-center rounded-lg bg-ink px-4 text-sm font-semibold text-surface hover:opacity-90">
          Open the dashboard
        </Link>
        <Link href="/" className="inline-flex h-10 items-center rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-ink hover:border-line-strong">
          Back to home
        </Link>
      </div>
    </div>
  );
}
