const PROBE = 'https://staff.invalid';

/**
 * A path on this site to go back to after sign-in, or the fallback. Rejects anything a browser
 * would send to another host: "//host", "/\host", or tabs and newlines that collapse into those.
 */
export function safeReturnPath(raw: string | null | undefined, fallback = '/desk') {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return fallback;
  try {
    const url = new URL(raw, PROBE);
    return url.origin === PROBE ? url.pathname + url.search + url.hash : fallback;
  } catch {
    return fallback;
  }
}
