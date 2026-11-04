import { withSerwist } from '@serwist/turbopack';
import type { NextConfig } from 'next';
import { apiBaseUrl } from './src/lib/api-base';

const API_BASE_URL = apiBaseUrl();

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // A stray lockfile in a parent folder would otherwise be taken as the workspace root.
  turbopack: { root: __dirname },
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${API_BASE_URL}/v1/:path*`,
      },
      {
        source: '/v1/:path*',
        destination: `${API_BASE_URL}/v1/:path*`,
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
