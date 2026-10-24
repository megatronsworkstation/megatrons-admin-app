import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Megatron Staff',
    short_name: 'Megatron',
    description: "Front desk, payments and admin for Megatron's Workstation.",
    start_url: '/desk',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#f5f8f2',
    theme_color: '#f5f8f2',
    categories: ['business', 'productivity'],
    icons: [
      // Megatron's app icon (public/pwa-icon). The maskable one keeps the mark inside the safe circle.
      { src: '/pwa-icon/192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/pwa-icon/512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/pwa-icon/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Payments to review', url: '/payments' },
      { name: 'Sell a pass', url: '/desk?sell=1' },
    ],
  };
}
