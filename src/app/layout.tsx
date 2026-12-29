import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, DM_Sans, Noto_Sans_SC } from 'next/font/google';
import './globals.css';
import { ShakeLabProvider } from '@/context/ShakeLabContext';
import { AppShell } from '@/components/layout/AppShell';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-serif',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const notoSansSC = Noto_Sans_SC({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-sc',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'My Shake Lab — Personal Nutrition Café & Recipe Journal',
  description:
    'A little happiness in every glass. Personal digital nutrition café, dynamic Formula 1 shake recipe library, breakfast journal, pantry manager and meal planner.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'My Shake Lab',
  },
};

export const viewport: Viewport = {
  themeColor: '#FAF7F2',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${cormorant.variable} ${dmSans.variable} ${notoSansSC.variable}`}
    >
      <body
        suppressHydrationWarning
        className="font-sans antialiased bg-cafe-bg text-cafe-text"
      >
        <ShakeLabProvider>
          <AppShell>{children}</AppShell>
        </ShakeLabProvider>
      </body>
    </html>
  );
}
