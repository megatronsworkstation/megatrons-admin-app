/** Development only: runs the mock API in the browser when NEXT_PUBLIC_API_MOCKS=1. */
import { setupWorker, type SetupWorker } from 'msw/browser';
import { startClock } from './clock';
import { SCENARIOS, type Scenario } from './data';
import { createHandlers } from './handlers';

const KEY = 'mg-mock-scenario';

// Kept on globalThis so hot reloads reuse the running worker instead of starting a second one.
const g = globalThis as typeof globalThis & { __mgMocks?: Promise<{ worker: SetupWorker; scenario: Scenario }> };

/** Safe to call more than once: later calls (React's double effects, hot reloads) swap in fresh handlers. */
export async function startMocks() {
  if (g.__mgMocks) {
    const { worker, scenario } = await g.__mgMocks;
    worker.resetHandlers(...createHandlers(scenario));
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
  const worker = setupWorker(...createHandlers(scenario));
  await worker.start({ onUnhandledFrame: 'bypass', quiet: true });
  console.info(`[mock api] "${scenario}" day at ${clock}. Data resets on reload. Switch with ?mock=${SCENARIOS.join('|')} and ?clock=HH:MM|real`);
  return { worker, scenario };
}
