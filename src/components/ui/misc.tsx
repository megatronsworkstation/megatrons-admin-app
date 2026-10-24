import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Tone } from './chip';

export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd className={cn('inline-flex h-5 items-center rounded-[5px] bg-surface-3 px-1.5 font-mono text-[11px] font-medium text-fg-2 touch:hidden', className)}>
      {children}
    </kbd>
  );
}

export function SectionLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn('text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-3', className)}>{children}</p>;
}

const softTone: Record<Tone, string> = {
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  info: 'bg-info-soft text-info',
  accent: 'bg-accent-soft text-accent-fg',
  neutral: 'bg-surface-3 text-fg-2',
};

/** A tinted card that explains a situation: title, optional body, optional actions. */
export function Notice({
  tone = 'neutral',
  icon: Icon,
  title,
  children,
  action,
  className,
}: {
  tone?: Tone;
  icon: LucideIcon;
  title: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  const [bg, fg] = softTone[tone].split(' ');
  return (
    <div className={cn('flex items-start gap-3 rounded-xl p-3.5', bg, className)}>
      <Icon className={cn('mt-px size-[18px] shrink-0', fg)} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-fg">{title}</p>
        {children ? <div className="mt-0.5 text-[13px] leading-relaxed text-fg-2">{children}</div> : null}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2.5 px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-surface-2">
        <Icon className="size-[22px] text-accent-fg" aria-hidden />
      </span>
      <p className="font-display text-base font-semibold">{title}</p>
      {children ? <p className="max-w-xs text-[13px] leading-relaxed text-fg-2">{children}</p> : null}
      {action}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <span className={cn('block animate-pulse rounded-md bg-surface-3', className)} />;
}

export function SkeletonRows({ rows = 3 }: { rows?: number }) {
  return (
    <div className="divide-y divide-line" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex h-[58px] items-center gap-3 px-4">
          <Skeleton className="size-8 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-2.5 w-40" />
            <Skeleton className="h-2 w-24 bg-surface-2" />
          </div>
          <Skeleton className="h-5 w-20 rounded-full bg-surface-2" />
        </div>
      ))}
    </div>
  );
}

/** A labelled value row inside a bordered list. */
export function DetailRows({ children, className }: { children: React.ReactNode; className?: string }) {
  return <dl className={cn('divide-y divide-line rounded-xl border border-line', className)}>{children}</dl>;
}

export function DetailRow({ label, children, action, mono }: { label: string; children: React.ReactNode; action?: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex min-h-[42px] items-center gap-2.5 py-1 pl-3 pr-1.5 touch:min-h-12">
      <dt className="w-[96px] shrink-0 text-[13px] text-fg-3">{label}</dt>
      <dd className={cn('min-w-0 flex-1 text-sm font-medium', mono && 'font-mono')}>{children}</dd>
      {action}
    </div>
  );
}

export function Progress({ value, max, className }: { value: number; max: number; className?: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-surface-3', className)} role="progressbar" aria-valuenow={value} aria-valuemax={max}>
      <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${pct}%` }} />
    </div>
  );
}
