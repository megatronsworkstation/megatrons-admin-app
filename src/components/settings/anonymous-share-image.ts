import { LOGO_PATH } from '@/components/brand/logo';

export type ShareCardThread = {
  threadId: string;
  partCount: number;
  createdAt: string;
  parts: {
    id: string;
    partNumber: number;
    message: string;
    createdAt: string;
  }[];
};

// Design tokens: 3:4 portrait (1080x1440), full-bleed forest green + lime grid,
// squarish all-caps ANONYMOUS pill, clean white typography / thread spine.
const BG_FOREST = '#002B1A';
const GRID_LINE = 'rgba(170, 255, 126, 0.07)';
const LIME = '#AAFF7E';
const WHITE = '#FFFFFF';
const MUTED = 'rgba(255, 255, 255, 0.62)';
const DIVIDER = 'rgba(255, 255, 255, 0.16)';
const SPINE = 'rgba(170, 255, 126, 0.34)';
const BADGE_BG = '#123D2A';
const BADGE_BORDER = 'rgba(170, 255, 126, 0.38)';

const CARD_WIDTH = 1080;
const CARD_HEIGHT = 1440; // Strict 3:4 vertical portrait
const PADDING_X = 88;
const PADDING_TOP = 92;
const PADDING_BOTTOM = 84;
const CONTENT_WIDTH = CARD_WIDTH - PADDING_X * 2;
const FONT_FAMILY = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    if (!paragraph.trim()) {
      lines.push('');
      continue;
    }
    const words = paragraph.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        // Handle single very long unbroken strings gracefully
        if (ctx.measureText(word).width > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }

  return lines;
}

function formatCardDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

/**
 * Renders a share-worthy PNG image of a single or chained anonymous message.
 */
export async function renderAnonymousCardBlob(thread: ShareCardThread): Promise<Blob> {
  const isChained = thread.parts.length > 1;
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) throw new Error('Canvas is not supported in this browser.');

  const bodyFontSize = isChained ? 40 : 58;
  const bodyLineHeight = isChained ? 60 : 82;
  const badgeSize = 58;
  const badgeGap = 32;
  const partGap = 62;
  const textXOffset = isChained ? badgeSize + badgeGap : 0;
  const textMaxWidth = CONTENT_WIDTH - textXOffset;

  mctx.font = `${isChained ? 500 : 600} ${bodyFontSize}px ${FONT_FAMILY}`;
  const measuredParts = thread.parts.map((part) => ({
    ...part,
    lines: wrapText(mctx, part.message, textMaxWidth),
  }));

  const bodyHeight = measuredParts.reduce((total, part, idx) => {
    const minPartHeight = isChained ? Math.max(badgeSize, part.lines.length * bodyLineHeight) : part.lines.length * bodyLineHeight;
    return total + minPartHeight + (idx < measuredParts.length - 1 ? partGap : 0);
  }, 0);

  const headerHeight = 52;
  const headerGap = 72;
  const footerGap = 72;
  const footerHeight = 84;

  // Always preserve the 3:4 portrait aspect ratio (grow height only if text somehow overflows).
  const naturalHeight = PADDING_TOP + headerHeight + headerGap + bodyHeight + footerGap + footerHeight + PADDING_BOTTOM;
  const cardHeight = Math.max(CARD_HEIGHT, naturalHeight);

  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = cardHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not supported in this browser.');

  // 1. Background (Option A: #002B1A + subtle lime grid)
  ctx.fillStyle = BG_FOREST;
  ctx.fillRect(0, 0, CARD_WIDTH, cardHeight);

  ctx.strokeStyle = GRID_LINE;
  ctx.lineWidth = 1.5;
  const gridStep = 56;
  ctx.beginPath();
  for (let x = gridStep; x < CARD_WIDTH; x += gridStep) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, cardHeight);
  }
  for (let y = gridStep; y < cardHeight; y += gridStep) {
    ctx.moveTo(0, y);
    ctx.lineTo(CARD_WIDTH, y);
  }
  ctx.stroke();

  // 2. Top header: squarish ANONYMOUS pill (Option B) + date on the right
  const tagText = 'ANONYMOUS';
  ctx.font = `800 22px ${FONT_FAMILY}`;
  const tagMetrics = ctx.measureText(tagText);
  const tagPadX = 20;
  const tagW = tagMetrics.width + tagPadX * 2;
  const tagH = 44;
  drawRoundedRect(ctx, PADDING_X, PADDING_TOP, tagW, tagH, 10);
  ctx.fillStyle = LIME;
  ctx.fill();

  ctx.fillStyle = BG_FOREST;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(tagText, PADDING_X + tagPadX, PADDING_TOP + tagH / 2 + 1);

  const dateStr = formatCardDate(thread.createdAt);
  if (dateStr) {
    ctx.font = `500 24px ${FONT_FAMILY}`;
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'right';
    ctx.fillText(dateStr, CARD_WIDTH - PADDING_X, PADDING_TOP + tagH / 2 + 1);
  }

  // 3. Message body (Option D: clean typography / connected thread spine)
  const contentTop = PADDING_TOP + headerHeight + headerGap;
  const contentBottom = cardHeight - PADDING_BOTTOM - footerHeight - footerGap;
  const availableBodySpace = contentBottom - contentTop;
  let y = contentTop + Math.max(0, (availableBodySpace - bodyHeight) / 2);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  if (!isChained) {
    ctx.font = `600 ${bodyFontSize}px ${FONT_FAMILY}`;
    ctx.fillStyle = WHITE;
    for (const line of measuredParts[0]!.lines) {
      ctx.fillText(line, PADDING_X, y);
      y += bodyLineHeight;
    }
  } else {
    const badgeCenters: { cx: number; cy: number }[] = [];
    const partPositions: number[] = [];

    // Precompute vertical positions so we can draw the spine behind the badges.
    let cursorY = y;
    for (let i = 0; i < measuredParts.length; i++) {
      partPositions.push(cursorY);
      const partHeight = Math.max(badgeSize, measuredParts[i]!.lines.length * bodyLineHeight);
      badgeCenters.push({ cx: PADDING_X + badgeSize / 2, cy: cursorY + badgeSize / 2 });
      cursorY += partHeight + partGap;
    }

    // Draw vertical connector spine
    if (badgeCenters.length > 1) {
      ctx.strokeStyle = SPINE;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(badgeCenters[0]!.cx, badgeCenters[0]!.cy);
      ctx.lineTo(badgeCenters[badgeCenters.length - 1]!.cx, badgeCenters[badgeCenters.length - 1]!.cy);
      ctx.stroke();
    }

    // Draw numbered circular badges and text
    for (let i = 0; i < measuredParts.length; i++) {
      const part = measuredParts[i]!;
      const topY = partPositions[i]!;
      const { cx, cy } = badgeCenters[i]!;
      const isLast = i === measuredParts.length - 1;

      ctx.beginPath();
      ctx.arc(cx, cy, badgeSize / 2, 0, Math.PI * 2);
      ctx.fillStyle = isLast ? LIME : BADGE_BG;
      ctx.fill();
      if (!isLast) {
        ctx.strokeStyle = BADGE_BORDER;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      ctx.font = `700 24px ${FONT_FAMILY}`;
      ctx.fillStyle = isLast ? BG_FOREST : LIME;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(part.partNumber), cx, cy + 1);

      ctx.font = `500 ${bodyFontSize}px ${FONT_FAMILY}`;
      ctx.fillStyle = WHITE;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      let lineY = topY + 2;
      for (const line of part.lines) {
        ctx.fillText(line, PADDING_X + textXOffset, lineY);
        lineY += bodyLineHeight;
      }
    }
  }

  // 4. Footer: divider, Megatron logo on the left, megatronsworkstation.com on the right
  const footerTop = cardHeight - PADDING_BOTTOM - footerHeight;
  ctx.strokeStyle = DIVIDER;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PADDING_X, footerTop);
  ctx.lineTo(CARD_WIDTH - PADDING_X, footerTop);
  ctx.stroke();

  const logoDrawSize = 40;
  const logoCenterY = footerTop + footerHeight / 2 + 6;
  ctx.save();
  const scale = logoDrawSize / 1256;
  ctx.translate(PADDING_X, logoCenterY - (1256 * scale) / 2);
  ctx.scale(scale, scale);
  ctx.fillStyle = LIME;
  ctx.fill(new Path2D(LOGO_PATH));
  ctx.restore();

  ctx.font = `600 24px ${FONT_FAMILY}`;
  ctx.fillStyle = LIME;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('megatronsworkstation.com', CARD_WIDTH - PADDING_X, logoCenterY + 1);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not generate image.'));
      },
      'image/png',
      1,
    );
  });
}

export async function copyAnonymousCardImage(thread: ShareCardThread): Promise<void> {
  const blob = await renderAnonymousCardBlob(thread);
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
    throw new Error('Image copy is not supported in this browser. Try Download instead.');
  }
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}

export async function downloadAnonymousCardImage(thread: ShareCardThread): Promise<void> {
  const blob = await renderAnonymousCardBlob(thread);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const shortId = thread.threadId.slice(0, 8);
  link.href = url;
  link.download = `megatrons-anonymous-${shortId}.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
