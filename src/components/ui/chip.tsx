import type { LucideIcon } from 'lucide-react';
import { tv } from 'tailwind-variants';

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'accent' | 'neutral';

const chip = tv({
  base: 'inline-flex h-[22px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-xs font-medium',
  variants: {
    tone: {
      success: 'bg-success-soft text-success',
      warning: 'bg-warning-soft text-warning',
      danger: 'bg-danger-soft text-danger',
      info: 'bg-info-soft text-info',
      accent: 'bg-accent-soft text-accent-fg',
      neutral: 'bg-surface-3 text-fg-2',
    },
  },
  defaultVariants: { tone: 'neutral' },
});

export function Chip({ tone, icon: Icon, children, className }: { tone?: Tone; icon?: LucideIcon; children: React.ReactNode; className?: string }) {
  return (
    <span className={chip({ tone, className })}>
      {Icon ? <Icon className="size-3" aria-hidden /> : null}
      {children}
    </span>
  );
}

const COUNT_TONES = {
  neutral: 'bg-surface-3 font-semibold text-fg-2',
  accent: 'bg-accent font-bold text-on-accent',
  warning: 'bg-warning font-bold text-bg',
};

export function Count({ value, strong, tone = strong ? 'accent' : 'neutral' }: { value: number | string; strong?: boolean; tone?: keyof typeof COUNT_TONES }) {
  return <span className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] ${COUNT_TONES[tone]}`}>{value}</span>;
}
