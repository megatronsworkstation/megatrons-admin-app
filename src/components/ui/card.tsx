import * as React from 'react';
import { cn } from '@/lib/utils';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {}

export function Card({ className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-xl border border-slate-700/60 bg-[#1a1f2e] shadow-lg',
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: CardProps) {
  return <div className={cn('px-5 py-4 border-b border-slate-700/60', className)} {...props} />;
}

export function CardTitle({ className, children }: { className?: string; children: React.ReactNode }) {
  return <h3 className={cn('text-sm font-semibold text-slate-300 uppercase tracking-wider', className)}>{children}</h3>;
}

export function CardBody({ className, ...props }: CardProps) {
  return <div className={cn('p-5', className)} {...props} />;
}

export const CardContent = CardBody;

