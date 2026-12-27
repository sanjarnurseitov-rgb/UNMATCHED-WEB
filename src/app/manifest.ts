import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Unmatched — статистика матчей',
    short_name: 'Unmatched',
    description: 'Статистика героев, игроков и команд, история матчей и правила.',
    lang: 'ru',
    start_url: '/stats',
    scope: '/',
    display: 'standalone',
    background_color: '#06080f',
    theme_color: '#0a0e1a',
    icons: [
      { src: '/unmatched-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/unmatched-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/unmatched-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'История матчей', url: '/history' },
      { name: 'Матчапы', url: '/matchups' },
      { name: 'FAQ', url: '/faq' },
    ],
  };
}
