import * as React from 'react';
import { cn } from '@/lib/utils';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'muted' | 'outline';
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors',
        {
          'bg-orange-500/20 text-orange-400 border border-orange-500/30': variant === 'default',
          'bg-green-500/20 text-green-400 border border-green-500/30': variant === 'success',
          'bg-amber-500/20 text-amber-400 border border-amber-500/30': variant === 'warning',
          'bg-red-500/20 text-red-400 border border-red-500/30': variant === 'danger',
          'bg-slate-500/20 text-slate-400 border border-slate-500/30': variant === 'muted',
          'bg-transparent text-slate-400 border border-slate-600': variant === 'outline',
        },
        className
      )}
      {...props}
    />
  );
}
