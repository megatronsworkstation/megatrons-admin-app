// Receipt text helpers, shared by the receipt image and viewer. Pure — no DB or secrets.

export const BUSINESS_NAME = 'Megatrons Workstation';
export const BUSINESS_TZ = 'Africa/Lagos';

// MW-000123
export const receiptNumber = (n: number) => `MW-${String(n).padStart(6, '0')}`;

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

// "2 Nov 2026" and "3:14 pm", in Lagos time whatever the server's zone.
export function lagosDateParts(d: Date | string): { date: string; time: string } {
  const dateObj = typeof d === 'string' ? new Date(d) : d;
  const date = new Intl.DateTimeFormat('en-GB', {
    timeZone: BUSINESS_TZ,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(dateObj);
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: BUSINESS_TZ,
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: 'h12',
  })
    .format(dateObj)
    .replace(/\s/g, ' ')
    .toLowerCase();
  return { date, time };
}

// "₦12,500" — the ₦ comes from the display font (Space Grotesk carries it).
export const naira = (n: number) => `₦${n.toLocaleString('en-NG')}`;

export interface ReceiptItem {
  tag: string; // "Basic", "VIP", "Add-on", "Other"
  title: string; // "1 Hour", "Daily", "Upgrade to 4 Hours"
  detail: string | null; // "× 2", "1 person × 2 hrs"
}

// "Basic — 1 Hour" → { tag: "Basic", plan: "1 Hour" }
function splitPlan(name: string): { tag: string; plan: string } {
  const i = name.indexOf(' — ');
  if (i < 0) return { tag: 'Pass', plan: name.trim() };
  return { tag: name.slice(0, i).trim(), plan: name.slice(i + 3).trim() };
}

const UPGRADE_RE = /^(?:top-up|upgrade):\s*(.+?)\s*→\s*(.+)$/i;
const EXTRA_TIME_RE = /^extra time:\s*(.+?)\s*\+\s*(\d+)\s*hrs?$/i;
const PEOPLE_RE = /\s*[×x]\s*\d+\s*\(([^)]*)\)\s*$/i;
const QTY_RE = /\s*[×x]\s*(\d+)\s*$/;

export function receiptItems(summary: string | null, fallback?: string | null): ReceiptItem[] {
  const text = (summary ?? fallback ?? '').trim();
  if (!text) return [{ tag: 'Pass', title: 'Coworking Pass', detail: null }];

  const up = text.match(UPGRADE_RE);
  if (up) {
    const from = splitPlan(up[1]);
    const to = splitPlan(up[2]);
    return [
      {
        tag: to.tag,
        title: `Upgrade to ${to.plan}`,
        detail: `from ${from.tag === to.tag ? from.plan : `${from.tag} ${from.plan}`}`,
      },
    ];
  }

  const extra = text.match(EXTRA_TIME_RE);
  if (extra) {
    const p = splitPlan(extra[1]);
    const h = Number(extra[2]);
    return [{ tag: p.tag, title: `Extra time · ${p.plan}`, detail: `+${h} ${h === 1 ? 'hr' : 'hrs'}` }];
  }

  return text.split(',').map((raw) => {
    const seg = raw.trim();
    if (seg.startsWith('Other — ')) {
      return { tag: 'Other', title: seg.slice('Other — '.length), detail: null };
    }
    const people = seg.match(PEOPLE_RE);
    if (people) {
      return { ...pick(seg.replace(PEOPLE_RE, '')), detail: people[1].trim() };
    }
    const qty = seg.match(QTY_RE);
    if (qty) return { ...pick(seg.replace(QTY_RE, '')), detail: `× ${qty[1]}` };
    return { ...pick(seg), detail: null };
  });
}

const pick = (name: string) => {
  const { tag, plan } = splitPlan(name);
  return { tag, title: plan };
};
