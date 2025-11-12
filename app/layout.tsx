import './globals.css';
import { ReactNode } from 'react';
import { Inter } from 'next/font/google';
import { Providers } from '@/components/providers';
import { AppHeader } from '@/components/app-header';

const inter = Inter({ subsets: ['latin'] });

export const metadata = {
  title: 'IEEE Volunteer Tracking',
  description: 'Track volunteer time and manage organizations securely.'
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <body className={`${inter.className} bg-slate-50 text-slate-900`}>
        <Providers>
          <AppHeader />
          <main className="min-h-screen">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
