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
  title: 'Event Details & Ticket Pass',
  description: 'View event details, manage your registration, and access your ticket pass.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
