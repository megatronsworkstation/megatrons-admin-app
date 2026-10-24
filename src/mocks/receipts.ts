/** Development-only: fake bank-transfer receipts for the mock API, as data URLs. */
import type { Purchase, Receipt } from './data';

const naira = (kobo: number) => `₦${(kobo / 100).toLocaleString('en-NG')}`;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

interface Lines {
  sender: string;
  amountKobo: number;
  reference: string;
  transaction: string;
  when: string;
}

function lines(p: Purchase, r: Receipt): Lines {
  // A replaced receipt (version 1 of 2) shows a short payment, so the change is visible.
  const amount = r.version === 1 && r.id !== p.latestReceipt?.id ? p.paymentInstructions.amountKobo - 500000 : p.paymentInstructions.amountKobo;
  return {
    sender: p.customer.name ?? p.customer.email,
    amountKobo: amount,
    reference: p.paymentReference,
    transaction: `FT${r.checksum.replace(/\D/g, '').padEnd(10, '7').slice(0, 10)}`,
    when: new Date(r.uploadedAt).toLocaleString('en-NG', { timeZone: 'Africa/Lagos', dateStyle: 'medium', timeStyle: 'short' }),
  };
}

export function receiptSvg(p: Purchase, r: Receipt) {
  const l = lines(p, r);
  const row = (y: number, label: string, value: string) =>
    `<text x="32" y="${y}" fill="#6b7280" font-size="15">${esc(label)}</text><text x="368" y="${y}" fill="#111827" font-size="15" font-weight="600" text-anchor="end">${esc(value)}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="640" viewBox="0 0 400 640" font-family="Helvetica, Arial, sans-serif">
<rect width="400" height="640" fill="#f3f4f6"/>
<rect x="16" y="16" width="368" height="608" rx="18" fill="#ffffff"/>
<circle cx="200" cy="92" r="30" fill="#16a34a"/><path d="M186 92l10 10 18-20" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<text x="200" y="158" fill="#111827" font-size="18" text-anchor="middle">Transfer successful</text>
<text x="200" y="200" fill="#111827" font-size="34" font-weight="700" text-anchor="middle">${esc(naira(l.amountKobo))}</text>
<text x="200" y="226" fill="#6b7280" font-size="14" text-anchor="middle">${esc(l.when)}</text>
<line x1="32" y1="252" x2="368" y2="252" stroke="#e5e7eb"/>
${row(290, 'From', l.sender)}
${row(326, 'To', p.paymentInstructions.accountName)}
${row(362, 'Bank', p.paymentInstructions.bankName)}
${row(398, 'Account', p.paymentInstructions.accountNumber)}
${row(434, 'Narration', l.reference)}
${row(470, 'Transaction ID', l.transaction)}
${row(506, 'Status', 'Successful')}
<line x1="32" y1="540" x2="368" y2="540" stroke="#e5e7eb"/>
<text x="200" y="584" fill="#9ca3af" font-size="12" text-anchor="middle">Sample receipt · mock data</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** A one-page PDF built by hand (Helvetica has no ₦, so amounts say NGN). */
export function receiptPdf(p: Purchase, r: Receipt) {
  const l = lines(p, r);
  const pdfText = (s: string) => s.replace(/[\\()]/g, (c) => `\\${c}`).replace(/[^\x20-\x7e]/g, '');
  const text = [
    ['Transfer receipt', 22, 380],
    [`NGN ${(l.amountKobo / 100).toLocaleString('en-NG')}`, 18, 345],
    [`From: ${l.sender}`, 12, 300],
    [`To: ${p.paymentInstructions.accountName}, ${p.paymentInstructions.bankName}`, 12, 280],
    [`Account: ${p.paymentInstructions.accountNumber}`, 12, 260],
    [`Narration: ${l.reference}`, 12, 240],
    [`Transaction ID: ${l.transaction}`, 12, 220],
    [`Date: ${l.when}`, 12, 200],
    ['Sample receipt - mock data', 9, 40],
  ] as const;
  const stream = text.map(([s, size, y]) => `BT /F1 ${size} Tf 30 ${y} Td (${pdfText(s)}) Tj ET`).join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 320 420] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let body = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((o, i) => {
    offsets.push(body.length);
    body += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return `data:application/pdf;base64,${btoa(body)}`;
}
