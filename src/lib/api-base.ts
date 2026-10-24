/** The Megatron API's base URL: API_URL, else NEXT_PUBLIC_API_URL, else a local API. Used by the /api rewrite and server-side calls. */
export function apiBaseUrl() {
  let url = (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').trim().replace(/\/+$/, '');
  if (!url.startsWith('http://') && !url.startsWith('https://')) url = `https://${url}`;
  return url;
}
