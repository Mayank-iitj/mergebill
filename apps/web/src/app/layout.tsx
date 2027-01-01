import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geist = Geist({ subsets: ['latin'], variable: '--font-geist', display: 'swap' });
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://mergebill.dev'),
  title: { default: 'MergeBill — the maintenance bill for AI-written code', template: '%s · MergeBill' },
  description:
    'MergeBill reads your git history and puts a deterministic dollar figure on the maintenance cost of AI-written code. Rule-based attribution, line-survival analysis, and an explainable Maintenance Risk Score. No LLMs.',
  applicationName: 'MergeBill',
  openGraph: {
    title: 'MergeBill — the maintenance bill for AI-written code',
    description:
      'Attribute every merged line to an AI agent or a human, measure 30-day rework and reverts, and get a monthly maintenance bill you can defend line by line.',
    type: 'website',
    siteName: 'MergeBill',
  },
  twitter: { card: 'summary_large_image', title: 'MergeBill', description: 'The maintenance bill for AI-written code.' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0c10' },
  ],
};

const themeScript = `try{var t=localStorage.getItem('mb-theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${geist.variable} ${geistMono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen bg-surface text-ink antialiased">{children}</body>
    </html>
  );
}
