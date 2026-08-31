import './globals.css';
import type { Metadata } from 'next';
import { Outfit, Space_Grotesk, Space_Mono } from 'next/font/google';
import { Suspense } from 'react';
import { ThemeProvider } from '../components/ThemeProvider';
import TopNav from '../components/TopNav';
import BottomNav from '../components/BottomNav';
import AuthProvider from '../components/AuthProvider';
import CookieConsent from '../components/CookieConsent';
import ParticleCanvas from '../components/ParticleCanvas';
import OnboardingWizard from '../components/OnboardingWizard';

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-outfit',
  display: 'swap',
});

const grotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-grotesk',
  display: 'swap',
});

const spaceMono = Space_Mono({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'BEAT MATCH',
  description: 'Listen together, in perfect sync.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <body className={`${outfit.variable} ${grotesk.variable} ${spaceMono.variable}`}>
        <ThemeProvider>
          <a href="#main-content" className="skip-link">
            Skip to content
          </a>
          <AuthProvider>
            <ParticleCanvas />
            <div className="app-shell" style={{ position: 'relative', zIndex: 1 }}>
              <TopNav />
              <main id="main-content" className="site-main">
                {children}
              </main>
              <BottomNav />
            </div>
            <CookieConsent />
            <Suspense fallback={null}>
              <OnboardingWizard />
            </Suspense>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
