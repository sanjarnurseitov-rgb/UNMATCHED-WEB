import Link from 'next/link';
import styles from './home.module.css';

export const metadata = { title: 'Unmatched — главная' };

const sections = [
  ['/stats', 'Основная статистика', 'Игроки, герои, команды и поля боя'],
  ['/matchups', 'Матчапы', 'Сравнение героев и их немезиды'],
  ['/history', 'История', 'Сыгранные партии и результаты'],
  ['/faq', 'FAQ', 'Правила, карты и спорные ситуации'],
];

export default function HomePage() {
  return (
    <section className={styles.home}>
      <h1 className="sr-only">Unmatched — разделы сайта</h1>
      <div className={styles.grid}>
        {sections.map(([path,title,description])=>(
          <Link className={styles.tile} href={path} key={path} prefetch={false}>
            <span aria-hidden="true" className={styles.art} />
            <div className={styles.copy}>
              <h2>{title}</h2>
              <p>{description}</p>
            </div>
            <span className={styles.arrow} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 12h16m-7-7 7 7-7 7"/>
              </svg>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
