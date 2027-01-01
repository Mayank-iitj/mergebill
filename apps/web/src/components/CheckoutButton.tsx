'use client';

import { useState } from 'react';
import { clsx } from 'clsx';
import { Loader2 } from 'lucide-react';

export function CheckoutButton({
  plan,
  children,
  variant = 'primary',
  className,
}: {
  plan: 'team' | 'scale';
  children: React.ReactNode;
  variant?: 'primary' | 'secondary';
  className?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function start() {
    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; message?: string; error?: string };
      if (res.ok && data.url) {
        window.location.assign(data.url);
        return;
      }
      setMessage(data.message ?? data.error ?? 'Checkout is not available right now.');
    } catch {
      setMessage('Could not reach the billing endpoint. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className={className}>
        <button
        type="button"
        onClick={start}
        disabled={loading}
        className={clsx(
          'inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg px-4 text-sm font-semibold transition-opacity disabled:opacity-60',
          variant === 'primary' ? 'bg-ink text-surface hover:opacity-90' : 'border border-line bg-surface text-ink hover:border-line-strong',
        )}
      >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {children}
        </button>
      </div>
      {message ? (
        <p
          role="status"
          className="mt-1 w-full basis-full rounded-lg border border-line bg-surface-2 px-3 py-2 text-xs leading-relaxed text-ink-2"
        >
          {message}
        </p>
      ) : null}
    </>
  );
}
