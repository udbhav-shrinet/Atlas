import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/providers';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'DEFCON ATLAS — Nuclear Escalation Risk Intelligence',
  description: 'Calm, transparent, evidence-based intelligence dashboard for global nuclear-escalation and large-scale-conflict risk.',
  keywords: ['nuclear risk', 'escalation monitoring', 'conflict forecasting', 'geopolitical intelligence', 'NERI'],
  authors: [{ name: 'DEFCON ATLAS Team' }],
  creator: 'DEFCON ATLAS',
  publisher: 'DEFCON ATLAS',
  robots: 'index, follow',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    siteName: 'DEFCON ATLAS',
    title: 'DEFCON ATLAS — Nuclear Escalation Risk Intelligence',
    description: 'Calm, transparent, evidence-based intelligence dashboard for global nuclear-escalation and large-scale-conflict risk.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DEFCON ATLAS — Nuclear Escalation Risk Intelligence',
    description: 'Calm, transparent, evidence-based intelligence dashboard for global nuclear-escalation and large-scale-conflict risk.',
  },
  verification: {
    other: {
      'security.txt': '/security.txt',
    },
  },
};

export const viewport: Viewport = {
  themeColor: '#0a0a0a',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} font-sans`} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-terminal-bg text-terminal-fg">
        <div className="relative min-h-screen">
          {/* Scanline overlay for terminal aesthetic */}
          <div className="scanline-overlay fixed inset-0 pointer-events-none z-50" aria-hidden="true" />
          <Providers>{children}</Providers>
        </div>
      </body>
    </html>
  );
}