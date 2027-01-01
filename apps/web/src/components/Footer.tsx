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
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-5">
          <div className="col-span-2">
            <Logo />
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">
              The maintenance bill for AI-written code. Deterministic attribution, line-survival analysis, and an explainable risk score — straight from git history.
            </p>
            <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-line bg-surface-2 px-3 py-1 text-[11px] font-medium text-ink-2">
              No LLMs · No embeddings · No code retention
            </p>
          </div>
          {COLS.map((col) => (
            <div key={col.title}>
              <div className="kicker mb-3">{col.title}</div>
              <ul className="space-y-2">
                {col.links.map((l) => (
                  <li key={l.href + l.label}>
                    <Link href={l.href} className="text-sm text-ink-2 hover:text-accent">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-line pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>© 2027 MergeBill, Inc. All rights reserved.</span>
          <span>Every number on this site is computed by the same open engine that ships in the CLI.</span>
        </div>
      </div>
    </footer>
  );
}
