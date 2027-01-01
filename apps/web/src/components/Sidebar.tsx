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
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-16 items-center gap-2 border-b border-line px-5">
          <Logo href="/" />
        </div>
        <div className="px-3 pt-4">
          <div className="mb-2 flex items-center gap-1.5 rounded-lg border border-warn/25 bg-warn-soft px-2.5 py-1.5 text-[11px] font-medium text-warn">
            <FlaskConical className="h-3.5 w-3.5 shrink-0" />
            Demo workspace · synthetic
          </div>
        </div>
        <nav className="flex-1 space-y-0.5 px-3 py-3" aria-label="Dashboard">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href, item.exact);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={clsx(
                  'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
                  active ? 'bg-accent-soft text-accent' : 'text-ink-2 hover:bg-surface-2 hover:text-ink',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-line p-3">
          <div className="rounded-lg border border-line bg-surface-2 p-3">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-ink">{demo.org.name}</span>
              <span className="rounded border border-accent/20 bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent">{demo.org.plan}</span>
            </div>
            <div className="mt-1 text-[11px] text-muted">
              {demo.repos.length} repos · {demo.org.members} engineers · ${demo.org.hourlyRate}/h
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <Link href="/" className="inline-flex items-center gap-1.5 rounded-md px-1 py-1 text-xs text-muted hover:text-ink">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to site
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </aside>

      <div className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Logo href="/" />
          <div className="flex items-center gap-2">
            <Link href="/" className="text-xs text-muted hover:text-ink">
              Site
            </Link>
            <ThemeToggle />
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2" aria-label="Dashboard">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href, item.exact);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={clsx(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium',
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
