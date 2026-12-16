'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { CSSProperties } from 'react';
import styles from './AppNav.module.css';

const sections = [
  ['/', 'Главная', '#e5e9f6', 'M3 10 12 3l9 7v11h-6v-7H9v7H3Z'],
  ['/stats', 'Статистика', '#ffd279', 'M7 3h10v5c0 8-10 8-10 0ZM7 5H3q0 6 5 6m9-6h4q0 6-5 6m-4 3v5m-4 2h8m-6-2h4'],
  ['/matchups', 'Матчапы', '#ff8877', 'M3 3l4 1 12 13-2 2L4 7ZM14 20l6-6m-2 4 3 3M14 9l4-5 3-1-1 4-4 4M9 14l-5 5m6 1-6-6m2 4-3 3'],
  ['/history', 'История', '#83ceff', 'M5 3h14M5 21h14M7 3v4l10 10v4M17 3v4L7 17v4M9 7h6M9 18h6'],
  ['/faq', 'FAQ', '#d6aeff', 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1Zm0 0v14'],
];

export function AppNav() {
  const pathname = usePathname();
  if (pathname === '/') return null;

  return (
    <header className={styles.header}>
      <nav className={styles.nav} aria-label="Навигация">
        {sections.map(([href, label, tone, path]) => (
          <Link key={href} href={href} className={styles.item}
            style={{ '--tone': tone } as CSSProperties}
            aria-current={pathname === href || pathname.startsWith(href + '/') ? 'page' : undefined}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={path} />
            </svg>
            <span>{href === '/stats' ? (
              <><span className={styles.full}>Основная статистика</span><span className={styles.short}>{label}</span></>
            ) : label}</span>
          </Link>
        ))}
      </nav>
    </header>
  );
}
