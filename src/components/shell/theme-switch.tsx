'use client';

import { Leaf, Moon, Sun, type LucideIcon } from 'lucide-react';
import { Button as AriaButton, ToggleButton, ToggleButtonGroup, type Key } from 'react-aria-components';
import { useTheme, type ThemeChoice } from '@/lib/theme';
import { cn } from '@/lib/utils';

const THEMES: { id: Exclude<ThemeChoice, 'device'>; label: string; icon: LucideIcon }[] = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'brand', label: 'Brand', icon: Leaf },
];

/** Light, Dark or Brand (Megatron green) for this device. "Match device" lives in Settings. */
export function ThemeSwitch({ compact }: { compact?: boolean }) {
  const { theme, setTheme } = useTheme();
  const current = THEMES.find((t) => t.id === theme) ?? THEMES[0];

  if (compact) {
    // Collapsed sidebar: one button that moves to the next theme.
    const next = THEMES[(THEMES.indexOf(current) + 1) % THEMES.length];
    const Icon = current.icon;
    return (
      <AriaButton
        onPress={() => setTheme(next.id)}
        aria-label={`Theme: ${current.label}. Switch to ${next.label}`}
        className="flex h-10 w-full cursor-default items-center justify-center rounded-lg text-fg-2 outline-none transition-colors data-hovered:bg-surface-2 data-hovered:text-fg data-focus-visible:ring-2 data-focus-visible:ring-accent touch:h-12"
      >
        <Icon className="size-[18px]" aria-hidden />
      </AriaButton>
    );
  }

  return (
    <ToggleButtonGroup
      aria-label="Theme"
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[current.id]}
      onSelectionChange={(keys: Set<Key>) => {
        const k = [...keys][0];
        if (k) setTheme(String(k) as ThemeChoice);
      }}
      className="grid grid-cols-3 gap-1 rounded-[10px] bg-surface-2 p-1"
    >
      {THEMES.map(({ id, label, icon: Icon }) => (
        <ToggleButton
          key={id}
          id={id}
          aria-label={label}
          className={cn(
            'flex h-8 cursor-default items-center justify-center gap-1.5 rounded-md text-xs font-medium text-fg-3 outline-none transition-colors touch:h-10',
            'data-hovered:text-fg data-focus-visible:ring-2 data-focus-visible:ring-accent',
            'data-selected:bg-surface data-selected:text-fg data-selected:shadow-sm',
          )}
        >
          <Icon className="size-3.5" aria-hidden />
          {label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
