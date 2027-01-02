import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Leviathan',
    short_name: 'Leviathan',
    description: 'Baca manga, manhwa, dan manhua gratis tanpa iklan.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0b0a12',
    theme_color: '#8b5cf6',
    orientation: 'portrait',
    icons: [
      {
        src: '/icons/logo.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icons/logo.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}