import { createSerwistRoute } from '@serwist/turbopack';

// Serves the bundled service worker at /serwist/sw.js (Turbopack has no plugin hook yet).
export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute({
  swSrc: 'src/app/sw.ts',
  useNativeEsbuild: true,
});
