import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'My Shake Lab — Personal Nutrition Café',
    short_name: 'My Shake Lab',
    description:
      'A little happiness in every glass. Personal digital nutrition café, dynamic Formula 1 shake recipe library, breakfast journal, pantry manager and meal planner.',
    start_url: '/',
    display: 'standalone',
    background_color: '#FAF7F2',
    theme_color: '#594437',
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
    ],
  };
}
