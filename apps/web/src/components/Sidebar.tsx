'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { clsx } from 'clsx';
import { LayoutDashboard, FolderGit2, Bot, BookOpen, SlidersHorizontal, ArrowLeft, FlaskConical } from 'lucide-react';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';
import { demo } from '@/lib/data';

const NAV = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/dashboard/repos', label: 'Repositories', icon: FolderGit2, exact: false },
  { href: '/dashboard/agents', label: 'Agents', icon: Bot, exact: false },
  { href: '/dashboard/methodology', label: 'Methodology', icon: BookOpen, exact: false },
  { href: '/dashboard/settings', label: 'Settings', icon: SlidersHorizontal, exact: false },
];

function isActive(pathname: string, href: string, exact: boolean) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar() {
  const pathname = usePathname() ?? '';

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-16 items-center px-5">
          <Logo href="/" />
        </div>

        {/* Workspace */}
        <div className="px-3">
          <div className="rounded-xl border border-line bg-surface-2/60 p-2.5">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink text-[13px] font-semibold text-surface"
                aria-hidden="true"
              >
                {demo.org.name.slice(0, 1)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-semibold tracking-[-0.01em] text-ink">{demo.org.name}</div>
                <div className="text-[11px] text-muted">
                  {demo.org.plan} plan · {demo.repos.length} repos
                </div>
              </div>
            </div>
            <div className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-warn/20 bg-warn-soft px-2 py-1 text-[11px] font-medium text-warn">
              <FlaskConical className="h-3 w-3 shrink-0" />
              Demo workspace · synthetic data
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4" aria-label="Dashboard">
          <div className="mb-2 px-2.5 text-[11px] font-medium text-muted">Workspace</div>
          <div className="space-y-0.5">
            {NAV.map((item) => {
              const active = isActive(pathname, item.href, item.exact);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={clsx(
                    'group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors duration-150',
                    active ? 'bg-accent-soft text-accent' : 'text-ink-2 hover:bg-surface-2 hover:text-ink',
                  )}
                >
                  <Icon className={clsx('h-4 w-4 shrink-0 transition-transform duration-150 group-hover:scale-[1.06]', active ? 'text-accent' : 'text-muted group-hover:text-ink')} />
                  <span className="flex-1">{item.label}</span>
                  {active ? <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" /> : null}
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="border-t border-line p-3">
          <div className="px-1 text-[11px] leading-relaxed text-muted">
            {demo.org.members} engineers · ${demo.org.hourlyRate}/h loaded rate · {demo.org.minutesPerLine} min per reworked line
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <Link
              href="/"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs text-muted transition-colors hover:bg-surface-2 hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to site
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </aside>

      <div className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-xl lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Logo href="/" />
          <div className="flex items-center gap-2">
            <Link href="/" className="rounded-lg px-2 py-1 text-xs text-muted transition-colors hover:text-ink">
              Site
            </Link>
            <ThemeToggle />
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2.5" aria-label="Dashboard">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href, item.exact);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={clsx(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
                  active ? 'bg-accent-soft text-accent' : 'text-ink-2 hover:bg-surface-2',
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </>
  );
}
