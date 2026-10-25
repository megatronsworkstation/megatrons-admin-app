import createFetchClient, { type Middleware } from 'openapi-fetch';
import createQueryClient from 'openapi-react-query';
import type { components, paths } from './schema';

export type Schemas = components['schemas'];
export type ApiErrorBody = Schemas['Error'];

/** Requests go through the Next.js rewrite at /api → API_URL, so cookies stay first-party. */
const API_BASE = '/api';

const idempotency: Middleware = {
  onRequest({ request }) {
    if (request.method !== 'GET' && request.method !== 'HEAD' && !request.headers.has('Idempotency-Key')) {
      request.headers.set('Idempotency-Key', crypto.randomUUID());
    }
    try {
      const url = new URL(request.url, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
      if (url.searchParams.get('cursor') === '0' || url.searchParams.get('cursor') === '') {
        url.searchParams.delete('cursor');
        return new Request(url.toString(), request);
      }
    } catch {}
    return request;
  },
};

// fetch is looked up per call (not captured once), so the development mock API can intercept it.
export const api = createFetchClient<paths>({ baseUrl: API_BASE, credentials: 'include', fetch: (input) => globalThis.fetch(input) });
api.use(idempotency);

export const $api = createQueryClient(api);

/** An API error as thrown by openapi-react-query: the JSON error body, or a network failure. */
export type ApiFailure = Partial<ApiErrorBody> | Error | undefined | null;

export function errorCode(error: ApiFailure): string | undefined {
  if (!error || error instanceof Error) return undefined;
  return error.code;
}
