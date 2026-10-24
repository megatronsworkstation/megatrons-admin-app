/**
 * Development only: runs the mock API inside the page when NEXT_PUBLIC_API_MOCKS=1.
 * It patches fetch in this tab (no service worker), so reloads and other tabs can't knock it out.
 */
import { FetchInterceptor } from '@mswjs/interceptors/fetch';
import { defineNetwork, InterceptorSource } from 'msw/experimental';
import { startClock } from './clock';
import { SCENARIOS, type Scenario } from './data';
import { createHandlers } from './handlers';

const KEY = 'mg-mock-scenario';

// Kept on globalThis so hot reloads reuse the running network instead of patching fetch twice.
const g = globalThis as typeof globalThis & { __mgMocks?: ReturnType<typeof start> };

/** Safe to call more than once: later calls (React's double effects, hot reloads) swap in fresh handlers. */
export async function startMocks() {
  if (g.__mgMocks) {
    const { network, scenario } = await g.__mgMocks;
    network.resetHandlers(...createHandlers(scenario));
    return;
  }
  g.__mgMocks = start();
  await g.__mgMocks;
}

async function start() {
  const clock = startClock();
  const requested = new URLSearchParams(location.search).get('mock');
  if (requested && (SCENARIOS as readonly string[]).includes(requested)) sessionStorage.setItem(KEY, requested);
  const scenario = (sessionStorage.getItem(KEY) as Scenario | null) ?? 'open';
  const network = defineNetwork({
    sources: [new InterceptorSource({ interceptors: [new FetchInterceptor()] })],
    handlers: createHandlers(scenario),
    onUnhandledFrame: 'bypass',
  });
  await network.enable();
  console.info(`[mock api] "${scenario}" day at ${clock}. Data resets on reload. Switch with ?mock=${SCENARIOS.join('|')} and ?clock=HH:MM|real`);
  return { network, scenario };
}
