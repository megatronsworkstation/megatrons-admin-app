/**
 * Development only: a simulated Lagos clock for mock mode, so every test session looks like a working
 * afternoon. The app and the mock API share it. ?clock=HH:MM picks the time, ?clock=real turns it off.
 */
const KEY = 'mg-mock-clock';

export function startClock() {
  const requested = new URLSearchParams(location.search).get('clock');
  if (requested) sessionStorage.setItem(KEY, requested);
  const setting = sessionStorage.getItem(KEY) ?? '14:00';
  const match = /^(\d{1,2}):(\d{2})$/.exec(setting);
  if (!match) return 'real time';

  const RealDate = Date;
  const realNow = RealDate.now();
  const hour = 3_600_000;
  const lagosMidnight = Math.floor((realNow + hour) / (24 * hour)) * 24 * hour - hour;
  const offset = lagosMidnight + Number(match[1]) * hour + Number(match[2]) * 60_000 - realNow;

  class LagosDate extends RealDate {
    constructor(...args: unknown[]) {
      if (args.length === 0) super(RealDate.now() + offset);
      else super(...(args as []));
    }
    static now() {
      return RealDate.now() + offset;
    }
  }
  globalThis.Date = LagosDate as DateConstructor;
  return `${setting} Lagos time`;
}
