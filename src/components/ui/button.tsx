import * as React from 'react';
import { cn } from '@/lib/utils';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'outline';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  loading?: boolean;
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  loading,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#0f1117] disabled:opacity-50 disabled:cursor-not-allowed',
        {
          'bg-orange-500 hover:bg-orange-600 text-white focus:ring-orange-500': variant === 'primary',
          'bg-slate-700 hover:bg-slate-600 text-slate-200 focus:ring-slate-500': variant === 'secondary',
          'bg-transparent hover:bg-slate-800 text-slate-400 hover:text-slate-200': variant === 'ghost',
          'bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30 focus:ring-red-500': variant === 'danger',
          'bg-green-500/20 hover:bg-green-500/30 text-green-400 border border-green-500/30 focus:ring-green-500': variant === 'success',
          'border border-slate-600 hover:border-orange-500 text-slate-300 hover:text-orange-400 bg-transparent': variant === 'outline',
          'text-xs px-2.5 py-1.5 h-7': size === 'sm',
          'text-sm px-4 py-2 h-9': size === 'md',
          'text-base px-6 py-3 h-11': size === 'lg',
          'h-8 w-8 p-0': size === 'icon',
        },
        className
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading && (
        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      )}
      {children}
    </button>
  );
}
