import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'LexAI',
    short_name: 'LexAI',
    description: 'AI-powered legal practice management platform',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    background_color: '#f7f3eb',
    theme_color: '#0f172a',
    icons: [],
  };
}
