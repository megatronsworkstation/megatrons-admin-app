import { withSerwist } from '@serwist/turbopack';
import type { NextConfig } from 'next';

let rawUrl = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

rawUrl = rawUrl.trim().replace(/\/+$/, '');
if (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://')) {
  rawUrl = `https://${rawUrl}`;
}
const API_BASE_URL = rawUrl;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // A stray lockfile in a parent folder would otherwise be taken as the workspace root.
  turbopack: { root: __dirname },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${API_BASE_URL}/:path*`,
      },
    ];
  },
  async redirects() {
    // Old routes from the previous admin, kept so bookmarks still work.
    return [
      // Names used briefly during the redesign.
      { source: '/history', destination: '/sessions', permanent: false },
      { source: '/reports', destination: '/analytics', permanent: false },
      // "Today" was renamed back to Desk; installed apps may still open /today.
      { source: '/today', destination: '/desk', permanent: false },
    ];
  },
};

export default withSerwist(nextConfig);
