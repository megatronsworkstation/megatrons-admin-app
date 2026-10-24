import { iconImage } from '@/components/brand/icon-image';

const SIZES = new Set([192, 512]);

export async function GET(_request: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params;
  const px = Number.parseInt(size, 10);
  if (!SIZES.has(px)) return new Response('Not found', { status: 404 });
  // Maskable icons need a wider safe zone so launchers can crop them to any shape.
  return iconImage(px, 0.24);
}
