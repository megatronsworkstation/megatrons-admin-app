import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { NextRequest } from 'next/server';
import { apiBaseUrl } from '@/lib/api-base';
import { receiptNumber } from '@/lib/receipts/format';
import { ReceiptImage, RECEIPT_WIDTH, receiptHeight, type ReceiptData } from '@/lib/receipts/ReceiptImage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const FONT_DIR = join(process.cwd(), 'src/lib/receipts/fonts');
const FONTS = [
  { name: 'Outfit', file: 'outfit-400.ttf', weight: 400 },
  { name: 'Outfit', file: 'outfit-600.ttf', weight: 600 },
  { name: 'Space Grotesk', file: 'space-grotesk-500.ttf', weight: 500 },
  { name: 'Space Grotesk', file: 'space-grotesk-700.ttf', weight: 700 },
] as const;

let fontCache: Promise<{ name: string; data: Buffer; weight: 400 | 500 | 600 | 700; style: 'normal' }[]> | null = null;
const loadFonts = () =>
  (fontCache ??= Promise.all(
    FONTS.map(async (f) => ({
      name: f.name,
      data: await readFile(join(FONT_DIR, f.file)),
      weight: f.weight,
      style: 'normal' as const,
    })),
  ));

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const cookie = req.headers.get('cookie');
  const auth = req.headers.get('authorization');

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (cookie) headers['cookie'] = cookie;
  if (auth) headers['authorization'] = auth;

  try {
    const apiBase = apiBaseUrl();
    const res = await fetch(`${apiBase}/v1/admin/purchases/${encodeURIComponent(id)}/receipt`, {
      headers,
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error(`[receipts] Failed to fetch receipt data for ${id} (status ${res.status}):`, errText);
      return new Response(res.statusText || 'Error fetching receipt', { status: res.status });
    }

    const data = (await res.json()) as ReceiptData;

    return new ImageResponse(<ReceiptImage d={data} />, {
      width: RECEIPT_WIDTH,
      height: receiptHeight(data),
      fonts: await loadFonts(),
      headers: {
        'Cache-Control': 'private, no-store',
        'Content-Disposition': `inline; filename="${receiptNumber(data.receiptNo)}.png"`,
        'X-Receipt-No': String(data.receiptNo),
      },
    });
  } catch (err) {
    console.error('Failed to generate receipt image:', err);
    return new Response('Failed to generate receipt', { status: 500 });
  }
}
