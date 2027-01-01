import { Sidebar } from '@/components/Sidebar';
import { demo } from '@/lib/data';

export const metadata = { title: 'Dashboard' };

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-surface-2">
      <Sidebar />
      <div className="lg:pl-[248px]">
        <main className="mx-auto max-w-[1240px] px-4 py-7 sm:px-6 lg:px-8 lg:py-9">{children}</main>
        <footer className="mx-auto flex max-w-[1240px] flex-col gap-1 px-4 pb-8 text-[11px] text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>
            MergeBill engine {demo.methodology.engineVersion} · analyzed {new Date(demo.analyzedAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })} · deterministic, no LLMs
          </span>
          <span>
            Demo data is synthetic and reproducible with <code className="font-mono">npm run demo:data</code>.
          </span>
        </footer>
      </div>
    </div>
  );
}
