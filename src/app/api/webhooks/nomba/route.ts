import { NextRequest, NextResponse } from 'next/server';
import { apiBaseUrl } from '@/lib/api-base';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  // Nomba validation ping
  return NextResponse.json({ ok: true });
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get('nomba-signature');
  const timestamp = request.headers.get('nomba-timestamp');

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (signature) headers['nomba-signature'] = signature;
  if (timestamp) headers['nomba-timestamp'] = timestamp;

  try {
    const apiBase = apiBaseUrl();
    const res = await fetch(`${apiBase}/v1/webhooks/nomba`, {
      method: 'POST',
      headers,
      body: rawBody,
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    console.error('Failed to proxy Nomba webhook to API:', err);
    return NextResponse.json({ error: 'Failed to process webhook' }, { status: 500 });
  }
}
