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
    background_color: '#00140c',
    theme_color: '#00140c',
    categories: ['business', 'productivity'],
    icons: [
      { src: '/pwa-icon/192', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/pwa-icon/512', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/pwa-icon/512', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Payments to review', url: '/payments' },
      { name: 'Sell a pass', url: '/desk?sell=1' },
    ],
  };
}
