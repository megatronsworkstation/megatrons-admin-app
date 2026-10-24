'use client';

import { Loader2, type LucideIcon } from 'lucide-react';
import {
  Button as AriaButton,
  Link as AriaLink,
  type ButtonProps as AriaButtonProps,
  type LinkProps as AriaLinkProps,
} from 'react-aria-components';
import { tv, type VariantProps } from 'tailwind-variants';

export const button = tv({
  base: [
    'relative inline-flex shrink-0 cursor-default select-none items-center justify-center gap-2 whitespace-nowrap rounded-[10px] font-semibold outline-none',
    'transition-[background-color,color,transform,opacity] duration-150',
    'data-focus-visible:ring-2 data-focus-visible:ring-accent data-focus-visible:ring-offset-2 data-focus-visible:ring-offset-bg',
    'data-pressed:scale-[0.98] data-disabled:opacity-45',
  ],
  variants: {
    variant: {
      primary: 'bg-accent text-on-accent data-hovered:brightness-105',
      secondary: 'border border-line bg-surface-2 text-fg data-hovered:bg-surface-3',
      ghost: 'text-fg-2 data-hovered:bg-surface-2 data-hovered:text-fg',
      danger: 'text-danger data-hovered:bg-danger-soft',
      'danger-soft': 'bg-danger-soft text-danger data-hovered:brightness-110',
      'danger-solid': 'bg-danger-solid text-white data-hovered:brightness-110',
    },
    size: {
      sm: 'h-8 px-3 text-[13px] touch:h-10',
      md: 'h-10 px-3.5 text-sm touch:h-11',
      lg: 'h-12 px-5 text-base',
    },
    block: { true: 'w-full' },
  },
  defaultVariants: { variant: 'secondary', size: 'md' },
});

type Variants = VariantProps<typeof button>;

interface CommonProps extends Variants {
  icon?: LucideIcon;
  className?: string;
  children?: React.ReactNode;
}

export function Button({ icon: Icon, variant, size, block, className, children, isPending, ...props }: Omit<AriaButtonProps, 'className' | 'children'> & CommonProps) {
  return (
    <AriaButton {...props} isPending={isPending} className={button({ variant, size, block, className })}>
      {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : Icon ? <Icon className="size-4" aria-hidden /> : null}
      {children}
    </AriaButton>
  );
}

export function LinkButton({ icon: Icon, variant, size, block, className, children, ...props }: Omit<AriaLinkProps, 'className' | 'children'> & CommonProps) {
  return (
    <AriaLink {...props} className={button({ variant, size, block, className })}>
      {Icon ? <Icon className="size-4" aria-hidden /> : null}
      {children}
    </AriaLink>
  );
}

export const iconButton = tv({
  base: [
    'inline-flex shrink-0 cursor-default items-center justify-center rounded-[10px] text-fg-2 outline-none transition-colors',
    'data-hovered:bg-surface-2 data-hovered:text-fg data-pressed:bg-surface-3',
    'data-focus-visible:ring-2 data-focus-visible:ring-accent data-disabled:opacity-40',
  ],
  variants: {
    outlined: { true: 'border border-line bg-surface-2' },
    size: { sm: 'size-8 touch:size-11', md: 'size-9 touch:size-11', lg: 'size-12' },
  },
  defaultVariants: { size: 'md' },
});

export function IconButton({
  icon: Icon,
  label,
  outlined,
  size,
  className,
  ...props
}: Omit<AriaButtonProps, 'className' | 'children'> & { icon: LucideIcon; label: string; outlined?: boolean; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  return (
    <AriaButton {...props} aria-label={label} className={iconButton({ outlined, size, className })}>
      <Icon className={size === 'lg' ? 'size-5' : 'size-[18px]'} aria-hidden />
    </AriaButton>
  );
}
