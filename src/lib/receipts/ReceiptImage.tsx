// The receipt as a Satori element tree (rendered to PNG by next/og). Satori
// lays out with flexbox only: every element with several children needs
// display:flex, and styles are inline.

import {
  BUSINESS_NAME,
  lagosDateParts,
  naira,
  receiptItems,
  receiptNumber,
  type ReceiptItem,
} from './format';

export interface ReceiptData {
  receiptNo: number;
  bookedFor?: string | null;
  customerName: string;
  amount: number;
  discountAmount?: number | null;
  voucherPercentOff?: number | null;
  summary?: string | null;
  items?: ReceiptItem[];
  seatPackage?: string | null;
  senderName: string;
  senderBank?: string | null;
  method: 'transfer' | 'cash' | 'pos';
  sessionId?: string | null;
  reference?: string | null;
  paidAt: Date | string;
}

export const RECEIPT_WIDTH = 1080;

const C = {
  frame: '#002b1a',
  frameDeep: '#001e12',
  brand: '#aaff7e',
  paper: '#fbfdfc',
  ink: '#002b1a',
  muted: '#5f6f67',
  faint: '#9aa8a1',
  rule: '#d3dad6',
  chip: '#eef3f0',
  paid: '#1f9e3a',
};

const DISPLAY = 'Space Grotesk';
const BODY = 'Outfit';

const PAPER_W = RECEIPT_WIDTH - 2 * 64;
const TOOTH = 34; // width of one torn-edge tooth
const TOOTH_H = 20;

// The torn top edge: a row of small triangles in the paper colour.
function TornEdge() {
  const teeth = Math.ceil(PAPER_W / TOOTH);
  let d = `M0 ${TOOTH_H}`;
  for (let i = 0; i < teeth; i++) {
    const x = i * TOOTH;
    d += ` L${x + TOOTH / 2} 0 L${Math.min(x + TOOTH, PAPER_W)} ${TOOTH_H}`;
  }
  d += ' Z';
  return (
    <svg width={PAPER_W} height={TOOTH_H} viewBox={`0 0 ${PAPER_W} ${TOOTH_H}`}>
      <path d={d} fill={C.paper} />
    </svg>
  );
}

// The app logo, in brand green.
function Logo({ size }: { size: number }) {
  return (
    <svg width={size} height={(size * 1256) / 1162} viewBox="0 0 1162 1256">
      <path
        d="M132.594 121.87L10.5935 1.37152H0.593536L88.5935 511.958L466.594 806.056V1167.55L580.594 1255.37L686.594 1183.89L700.594 806.056L1082.59 485.407L1160.59 1.37152L1032.59 121.87L950.594 426.179L592.594 726.404L212.594 436.391L132.594 121.87Z"
        fill={C.brand}
      />
      <path
        d="M188.594 142.372L382.594 197.522L424.594 340.503L588.594 456.931L762.594 328.248L780.594 197.522L978.594 142.372L918.594 409.952L588.594 667.319L252.594 409.952L188.594 142.372Z"
        fill={C.brand}
      />
      <path d="M104.594 620.339L150.594 934.899L434.594 1149.37L406.594 945.112L104.594 620.339Z" fill={C.brand} />
      <path
        d="M1068.59 620.339L1058.53 630.552L758.594 934.899L734.594 1133.03L1020.59 934.899L1058.53 630.552L1068.59 620.339Z"
        fill={C.brand}
      />
    </svg>
  );
}

const Label = ({ children }: { children: string }) => (
  <div style={{ fontSize: 19, letterSpacing: 3, color: C.faint, fontFamily: BODY, fontWeight: 600 }}>
    {children}
  </div>
);

const Rule = () => (
  <div style={{ display: 'flex', width: '100%', borderTop: `3px dashed ${C.rule}`, margin: '34px 0' }} />
);

function Row({
  label,
  value,
  strong,
  money,
}: {
  label: string;
  value: string;
  strong?: boolean;
  money?: boolean;
}) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 14 }}>
      <div style={{ fontSize: 26, color: C.muted }}>{label}</div>
      <div
        style={{
          fontSize: 26,
          color: C.ink,
          fontFamily: money ? DISPLAY : BODY,
          fontWeight: money ? 500 : strong ? 600 : 400,
          maxWidth: 560,
          textAlign: 'right',
          wordBreak: 'break-all',
        }}
      >
        {value}
      </div>
    </div>
  );
}

const lines = (text: string, perLine: number) => Math.max(1, Math.ceil(text.length / perLine));

export function receiptHeight(d: ReceiptData): number {
  const items = d.items?.length ? d.items : receiptItems(d.summary ?? null, d.seatPackage);
  const itemLines = items.reduce((n, it) => n + lines(it.title, 26), 0);
  const discount = d.discountAmount ? 2 : 0;
  const payRows =
    d.method === 'cash'
      ? 2
      : lines(d.senderName || '', 38) +
        (d.senderBank ? 1 : 0) +
        (d.sessionId ? 1 : 0) +
        (d.reference ? lines(d.reference, 38) : 0);
  return (
    950 +
    (d.bookedFor ? 52 : 0) +
    itemLines * 84 +
    discount * 40 +
    payRows * 40 +
    (lines(d.customerName || '', 26) - 1) * 44 +
    40
  );
}

export function ReceiptImage({ d }: { d: ReceiptData }) {
  const items = d.items?.length ? d.items : receiptItems(d.summary ?? null, d.seatPackage);
  const { date, time } = lagosDateParts(d.paidAt);
  const subtotal = d.amount + (d.discountAmount ?? 0);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: C.frame,
        backgroundImage: `linear-gradient(160deg, ${C.frame} 0%, ${C.frameDeep} 100%)`,
        padding: '64px 64px 72px',
        fontFamily: BODY,
        color: C.ink,
      }}
    >
      {/* Brand header on the dark frame */}
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 44 }}>
        <Logo size={70} />
        <div style={{ display: 'flex', flexDirection: 'column', marginLeft: 24 }}>
          <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 40, color: '#ffffff' }}>
            {BUSINESS_NAME}
          </div>
          <div style={{ fontSize: 20, letterSpacing: 5, color: C.brand, fontWeight: 600, marginTop: 4 }}>
            PAYMENT RECEIPT
          </div>
        </div>
      </div>

      {/* The paper slip, torn along the top */}
      <TornEdge />
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          flexGrow: 1,
          backgroundColor: C.paper,
          padding: '34px 56px 48px',
          borderBottomLeftRadius: 22,
          borderBottomRightRadius: 22,
        }}
      >
        {/* Receipt no. + PAID stamp */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <Label>RECEIPT NO.</Label>
            <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 40, marginTop: 6 }}>
              {receiptNumber(d.receiptNo)}
            </div>
          </div>
          <div
            style={{
              display: 'flex',
              border: `4px solid ${C.paid}`,
              color: C.paid,
              borderRadius: 14,
              padding: '6px 26px',
              fontFamily: DISPLAY,
              fontWeight: 700,
              fontSize: 36,
              letterSpacing: 8,
              transform: 'rotate(-7deg)',
            }}
          >
            PAID
          </div>
        </div>

        {/* Who and when */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 40 }}>
          <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 560 }}>
            <Label>BILLED TO</Label>
            <div style={{ fontSize: 36, fontWeight: 600, marginTop: 8, lineHeight: 1.2 }}>
              {d.customerName}
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <Label>DATE</Label>
            <div style={{ fontSize: 28, fontWeight: 600, marginTop: 8 }}>{date}</div>
            <div style={{ fontSize: 24, color: C.muted, marginTop: 2 }}>{time}</div>
          </div>
        </div>

        {/* Paid ahead: booked slot */}
        {d.bookedFor && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              marginTop: 24,
              padding: '12px 18px',
              borderRadius: 12,
              backgroundColor: '#e7efff',
              color: '#2f55b5',
            }}
          >
            <div style={{ fontSize: 22, fontWeight: 600, letterSpacing: 2 }}>BOOKED FOR</div>
            <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 28, marginLeft: 16 }}>
              {d.bookedFor}
            </div>
          </div>
        )}

        <Rule />

        {/* What was paid for */}
        <Label>DESCRIPTION</Label>
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 6 }}>
          {items.map((it, i) => (
            <div
              key={i}
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 18 }}
            >
              <div style={{ display: 'flex', alignItems: 'center', maxWidth: 640 }}>
                <div
                  style={{
                    display: 'flex',
                    backgroundColor: C.chip,
                    color: C.muted,
                    fontSize: 18,
                    fontWeight: 600,
                    letterSpacing: 2,
                    borderRadius: 8,
                    padding: '6px 12px',
                    marginRight: 16,
                  }}
                >
                  {it.tag.toUpperCase()}
                </div>
                <div style={{ fontFamily: DISPLAY, fontWeight: 500, fontSize: 32 }}>{it.title}</div>
              </div>
              {it.detail && <div style={{ fontSize: 26, color: C.muted }}>{it.detail}</div>}
            </div>
          ))}
        </div>

        <Rule />

        {d.discountAmount ? (
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: -14, marginBottom: 24 }}>
            <Row label="Subtotal" value={naira(subtotal)} money />
            <Row
              label={`Voucher${d.voucherPercentOff ? ` (${d.voucherPercentOff}% off)` : ''}`}
              value={`−${naira(d.discountAmount)}`}
              money
            />
          </div>
        ) : null}

        {/* Total */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: 30, fontWeight: 600 }}>Total paid</div>
          <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 64, letterSpacing: -1 }}>
            {naira(d.amount)}
          </div>
        </div>

        <Rule />

        {/* How it was paid */}
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: -14 }}>
          {d.method === 'cash' ? (
            <Row label="Method" value="Cash" strong />
          ) : d.method === 'pos' ? (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <Row label="Method" value="POS" strong />
              {d.sessionId && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    marginTop: 14,
                  }}
                >
                  <div style={{ fontSize: 26, color: C.muted }}>Session ID</div>
                  <div style={{ fontFamily: DISPLAY, fontWeight: 500, fontSize: 22, letterSpacing: 0.5 }}>
                    {d.sessionId}
                  </div>
                </div>
              )}
              {d.reference && <Row label="Reference" value={d.reference} />}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <Row label="Paid by" value={d.senderName} strong />
              {d.senderBank && <Row label="Method" value={`Bank transfer · ${d.senderBank}`} />}
              {d.sessionId && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    marginTop: 14,
                  }}
                >
                  <div style={{ fontSize: 26, color: C.muted }}>Session ID</div>
                  <div style={{ fontFamily: DISPLAY, fontWeight: 500, fontSize: 22, letterSpacing: 0.5 }}>
                    {d.sessionId}
                  </div>
                </div>
              )}
              {d.reference && <Row label="Reference" value={d.reference} />}
            </div>
          )}
        </div>

        {/* Sign-off */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            marginTop: 'auto',
            paddingTop: 40,
          }}
        >
          <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 30 }}>Thank you for working with us!</div>
          <div style={{ fontSize: 22, color: C.faint, marginTop: 8 }}>
            {`Keep this receipt for your records · ${receiptNumber(d.receiptNo)}`}
          </div>
        </div>
      </div>
    </div>
  );
}
