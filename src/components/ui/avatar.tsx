import { tv } from 'tailwind-variants';
import { initials } from '@/lib/format';

const avatar = tv({
  base: 'inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold',
  variants: {
    size: {
      xs: 'size-[22px] text-[10px]',
      sm: 'size-8 text-xs',
      md: 'size-10 text-sm',
      lg: 'size-12 text-base',
    },
    highlight: {
      true: 'bg-accent-soft text-accent-fg',
      false: 'bg-surface-3 text-fg-2',
    },
  },
  defaultVariants: { size: 'sm', highlight: false },
});

export function Avatar({ name, size, highlight, className }: { name: string | null | undefined; size?: 'xs' | 'sm' | 'md' | 'lg'; highlight?: boolean; className?: string }) {
  return (
    <span aria-hidden className={avatar({ size, highlight, className })}>
      {initials(name)}
    </span>
  );
}
