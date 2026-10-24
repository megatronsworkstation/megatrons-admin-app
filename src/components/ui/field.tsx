'use client';

import {
  FieldError,
  Input,
  Label,
  NumberField as AriaNumberField,
  Text,
  TextField as AriaTextField,
  type NumberFieldProps,
  type TextFieldProps,
} from 'react-aria-components';
import { cn } from '@/lib/utils';

export const inputClass = [
  'h-11 w-full rounded-[10px] border border-line-strong bg-surface px-3 text-[15px] text-fg outline-none transition-colors',
  'placeholder:text-fg-3 touch:h-12 touch:text-base',
  'data-focused:border-accent data-focused:ring-1 data-focused:ring-accent',
  'data-invalid:border-danger data-disabled:opacity-50',
].join(' ');

interface Extra {
  label?: string;
  description?: React.ReactNode;
  errorMessage?: string;
  placeholder?: string;
  mono?: boolean;
  className?: string;
  inputClassName?: string;
}

export function TextField({ label, description, errorMessage, placeholder, mono, className, inputClassName, ...props }: Omit<TextFieldProps, 'className'> & Extra) {
  return (
    <AriaTextField {...props} className={cn('flex flex-col gap-1.5', className)}>
      {label ? <Label className="text-[13px] font-medium text-fg-2">{label}</Label> : null}
      <Input placeholder={placeholder} className={cn(inputClass, mono && 'font-mono', inputClassName)} />
      {description ? <Text slot="description" className="text-xs text-fg-3">{description}</Text> : null}
      <FieldError className="text-xs text-danger">{errorMessage}</FieldError>
    </AriaTextField>
  );
}

/** Naira amounts: staff type naira, the value is naira (convert to kobo at the edge). */
export function NairaField({ label, description, className, ...props }: Omit<NumberFieldProps, 'className' | 'formatOptions'> & { label?: string; description?: React.ReactNode; className?: string }) {
  return (
    <AriaNumberField
      {...props}
      minValue={0}
      formatOptions={{ style: 'currency', currency: 'NGN', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }}
      className={cn('flex flex-col gap-1.5', className)}
    >
      {label ? <Label className="text-[13px] font-medium text-fg-2">{label}</Label> : null}
      <Input inputMode="numeric" className={cn(inputClass, 'font-semibold')} />
      {description ? <Text slot="description" className="text-xs text-fg-3">{description}</Text> : null}
    </AriaNumberField>
  );
}
