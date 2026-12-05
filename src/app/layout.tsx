import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Skill label: what an agent skill reaches for', template: '%s · Skill label' },
  description: 'Paste the GitHub link of an agent skill and see which hosts it contacts, what it sends, what it downloads and runs, with the exact lines. An automated reading, not a security audit.',
};

export const viewport: Viewport = {
  themeColor: [{ media: '(prefers-color-scheme: dark)', color: '#1b1410' }, { color: '#fff8ec' }],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-grouped">{children}</body>
    </html>
  );
}
