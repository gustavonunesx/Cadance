import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { SessionRefresh } from '@/components/session-refresh';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  weight: ['500', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Cadence',
  description: 'Seu cronograma diário realista',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={`dark ${inter.variable} ${jetBrainsMono.variable}`}>
      <body>
        {children}
        <SessionRefresh />
      </body>
    </html>
  );
}
