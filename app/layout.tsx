import './globals.css';
import type { Metadata, Viewport } from 'next';
import PWARegister from '@/components/PWARegister';

export const metadata: Metadata = {
  title: { default: 'CM Desk', template: '%s · CM Desk' },
  description: 'ClickMart finance desk',
  applicationName: 'CM Desk',
  robots: { index: false, follow: false, nocache: true, noarchive: true, nosnippet: true, noimageindex: true, googleBot: { index: false, follow: false, noarchive: true, nosnippet: true, noimageindex: true } },
  appleWebApp: { capable: true, title: 'CM Desk', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  icons: { icon: '/icon.png', apple: '/icons/apple-touch-icon.png' },
};
export const viewport: Viewport = { themeColor: '#ffffff', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}<PWARegister /></body>
    </html>
  );
}
