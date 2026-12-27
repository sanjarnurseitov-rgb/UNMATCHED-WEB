import type { Metadata, Viewport } from 'next';
import { Cinzel, Inter } from 'next/font/google';
import { AppNav } from '@/components/AppNav';
import './globals.css';

const cinzel = Cinzel({
  subsets: ['latin', 'latin-ext'],
  weight: ['500', '600', '700'],
  variable: '--font-cinzel',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-inter',
  display: 'swap',
});

export const viewport: Viewport = { themeColor: '#0a0e1a' };

export const metadata: Metadata = {
  applicationName: 'Unmatched',
  icons: { icon: '/unmatched-192.png', apple: '/unmatched-192.png' },
  title: 'Unmatched — статистика матчей',
  description:
    'Трекер матчей настольной игры Unmatched: винрейты игроков и героев, синергии, поля боя. Данные из Google Sheets.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  /*
   * The background artwork lives in `public/background.jpg`. It can be
   * replaced without touching the code by pointing this variable at another
   * URL (or at a file in `public/`).
   */
  const backgroundImage = process.env.NEXT_PUBLIC_BACKGROUND_IMAGE?.trim();

  return (
    <html lang="ru" className={`${cinzel.variable} ${inter.variable}`}>
      <body className="min-h-screen">
        <div
          className="app-background"
          aria-hidden="true"
          style={
            backgroundImage ? { backgroundImage: `url("${backgroundImage}")` } : undefined
          }
        />
        <div className="app-shell mx-auto flex min-h-screen max-w-[1600px] flex-col px-4 pb-16 sm:px-6 lg:px-8">
          <AppNav />

          <main className="flex-1 pt-6">{children}</main>

          <footer className="mt-12 border-t border-ink-700/60 pt-6 text-xs text-parch-600">
            <p>
              Данные хранятся в Google Sheets. Приложение читает таблицу напрямую через
              Sheets API.
            </p>
          </footer>
        </div>
      </body>
    </html>
  );
}
