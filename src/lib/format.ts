import { TZDate } from '@date-fns/tz';
import { format, formatDistanceStrict, isSameDay, isYesterday } from 'date-fns';
import { parsePhoneNumberFromString } from 'libphonenumber-js/min';

/** All business times are Lagos time (WAT), whatever the device's timezone. */
export const BUSINESS_TZ = 'Africa/Lagos';

export function wat(date: string | number | Date): TZDate {
  return new TZDate(new Date(date), BUSINESS_TZ);
}

export function naira(kobo: number | null | undefined): string {
  if (kobo == null) return '—';
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: kobo % 100 === 0 ? 0 : 2,
  }).format(kobo / 100);
}

export function time(date: string | Date | null | undefined): string {
  if (!date) return '—';
  return format(wat(date), 'h:mm a');
}

/** "Today", "Yesterday", "Mon 20", or "12 Oct". */
export function day(date: string | Date): string {
  const d = wat(date);
  const now = wat(Date.now());
  if (isSameDay(d, now)) return 'Today';
  if (isYesterday(d)) return 'Yesterday';
  const diffDays = (now.getTime() - d.getTime()) / 86_400_000;
  return diffDays < 7 ? format(d, 'EEE d') : format(d, 'd MMM');
}

export function dayTime(date: string | Date): string {
  return `${day(date)}, ${time(date)}`;
}

/** "9m", "2h 39m", "3 days". */
export function span(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ${minutes % 60}m`;
  return formatDistanceStrict(0, ms, { unit: 'day' });
}

export function since(date: string | Date): string {
  return span(Date.now() - new Date(date).getTime());
}

/** Accepts 0803…, +234803… or 803… and returns E.164, or null if it isn't a Nigerian number. */
export function normalisePhone(input: string): string | null {
  const parsed = parsePhoneNumberFromString(input.trim(), 'NG');
  return parsed?.isValid() ? parsed.number : null;
}

export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return 'No phone';
  const digits = phone.replace(/\D/g, '');
  return `••• ${digits.slice(-4)}`;
}

export function displayPhone(phone: string | null | undefined): string {
  if (!phone) return '—';
  const parsed = parsePhoneNumberFromString(phone, 'NG');
  return parsed ? parsed.formatNational() : phone;
}

export function initials(name: string | null | undefined, fallback = '?'): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return fallback;
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase();
}

export function firstName(name: string | null | undefined): string {
  return (name ?? '').trim().split(/\s+/)[0] || 'them';
}

/** 1,234,567 bytes → "1.2 MB". */
export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let n = bytes / 1024;
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i += 1;
  }
  return `${n >= 100 ? Math.round(n) : n.toFixed(1)} ${units[i]}`;
}
