import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import './globals.css';
import '@/features/event/event.css';
import '@/features/event/navigation.css';

const inter = localFont({
  src: './fonts/inter-var.woff2',
  display: 'swap',
  weight: '100 900',
  variable: '--font-inter',
});

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
