import { ImageResponse } from 'next/og';
import { LOGO_PATH } from './logo';

/** App icon: the lime mark on deep green. `pad` is the safe-area margin as a share of the size. */
export function iconImage(size: number, pad = 0.18) {
  const mark = Math.round(size * (1 - pad * 2));
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(140deg, #001E12, #002B1A)',
        }}
      >
        <svg width={mark} height={mark} viewBox="0 0 1162 1256">
          <path d={LOGO_PATH} fill="#AAFF7E" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
