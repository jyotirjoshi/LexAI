import type { Metadata, Viewport } from 'next';
import './globals.css';
import { NextAuthProvider } from '@/components/providers/SessionProvider';
import ThemeProvider from '@/components/providers/ThemeProvider';
import PWARegister from '@/components/providers/PWARegister';

import { SmoothScrollProvider } from '@/components/providers/SmoothScrollProvider';

export const metadata: Metadata = {
  title: {
    default: 'LexAI — AI-Powered Legal Practice Management',
    template: '%s | LexAI',
  },
  description:
    'LexAI is an intelligent legal practice management platform that leverages AI to streamline document review, legal research, draft generation, and matter management.',
  keywords: ['legal AI', 'practice management', 'legal software', 'document review', 'legal research'],
  authors: [{ name: 'LexAI' }],
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">
        <SmoothScrollProvider>
          <ThemeProvider>
            <NextAuthProvider>{children}</NextAuthProvider>
            <PWARegister />
          </ThemeProvider>
        </SmoothScrollProvider>
      </body>
    </html>
  );
}
