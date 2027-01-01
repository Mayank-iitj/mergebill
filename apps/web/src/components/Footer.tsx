import Link from 'next/link';
import { Logo } from './Logo';

const COLS: Array<{ title: string; links: Array<{ href: string; label: string }> }> = [
  {
    title: 'Product',
    links: [
      { href: '/dashboard', label: 'Live demo' },
      { href: '/pricing', label: 'Pricing' },
      { href: '/changelog', label: 'Changelog' },
      { href: '/dashboard/methodology', label: 'Methodology' },
    ],
  },
  {
    title: 'Developers',
    links: [
      { href: '/docs', label: 'Quickstart' },
      { href: '/docs#cli', label: 'CLI reference' },
      { href: '/docs#api', label: 'HTTP API' },
      { href: '/docs#github', label: 'GitHub App' },
    ],
  },
  {
    title: 'Trust',
    links: [
      { href: '/security', label: 'Security' },
      { href: '/privacy', label: 'Privacy' },
      { href: '/terms', label: 'Terms' },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-5">
          <div className="col-span-2">
            <Logo />
            <p className="mt-4 max-w-xs text-[14px] leading-relaxed text-muted">
              The maintenance bill for AI-written code. Deterministic attribution, line-survival analysis, and an explainable risk score —
              straight from git history.
            </p>
            <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface-2 px-3 py-1.5 text-[11px] font-medium text-ink-2">
              <span className="h-1.5 w-1.5 rounded-full bg-good" aria-hidden="true" />
              No LLMs · No embeddings · No code retention
            </p>
          </div>
          {COLS.map((col) => (
            <div key={col.title}>
              <div className="mb-4 text-[12px] font-semibold text-ink">{col.title}</div>
              <ul className="space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.href + l.label}>
                    <Link href={l.href} className="text-[13.5px] text-muted transition-colors hover:text-ink">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 flex flex-col gap-2 border-t border-line pt-6 text-[12px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>© 2027 MergeBill, Inc. All rights reserved.</span>
          <span>Every number on this site is computed by the same open engine that ships in the CLI.</span>
        </div>
      </div>
    </footer>
  );
}
