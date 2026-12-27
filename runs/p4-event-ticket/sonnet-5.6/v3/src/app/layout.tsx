import type { Metadata } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import './globals.css';

const inter = localFont({
  src: './fonts/inter-var.woff2',
  display: 'swap',
  weight: '100 900',
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: 'Ruby SG November Meetup',
  description: 'Event detail and ticket pass for Ruby SG November Meetup in Singapore.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
