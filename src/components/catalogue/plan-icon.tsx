import {
  Armchair,
  Briefcase,
  Building2,
  Calendar,
  CalendarCheck,
  CalendarDays,
  CalendarHeart,
  CalendarRange,
  Clock,
  Coffee,
  Crown,
  DoorOpen,
  Gem,
  Headphones,
  Hourglass,
  KeyRound,
  Laptop,
  Leaf,
  Lock,
  Mic,
  Monitor,
  Moon,
  Presentation,
  Rocket,
  Sparkles,
  Star,
  Sun,
  Sunrise,
  Sunset,
  Timer,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

/** The icons a plan can have (megatrons-api#17's PLAN_ICONS). No two plans on sale share one. */
export const PLAN_ICONS = {
  clock: Clock,
  timer: Timer,
  hourglass: Hourglass,
  sun: Sun,
  sunrise: Sunrise,
  sunset: Sunset,
  moon: Moon,
  calendar: Calendar,
  'calendar-days': CalendarDays,
  'calendar-range': CalendarRange,
  'calendar-check': CalendarCheck,
  'calendar-heart': CalendarHeart,
  crown: Crown,
  gem: Gem,
  star: Star,
  sparkles: Sparkles,
  rocket: Rocket,
  briefcase: Briefcase,
  laptop: Laptop,
  monitor: Monitor,
  coffee: Coffee,
  users: Users,
  presentation: Presentation,
  'door-open': DoorOpen,
  armchair: Armchair,
  lock: Lock,
  'key-round': KeyRound,
  zap: Zap,
  leaf: Leaf,
  'building-2': Building2,
  mic: Mic,
  headphones: Headphones,
} satisfies Record<string, LucideIcon>;

export type PlanIconName = keyof typeof PLAN_ICONS;
export const PLAN_ICON_NAMES = Object.keys(PLAN_ICONS) as PlanIconName[];

interface PlanLike {
  icon?: string | null;
  type?: string | null;
  durationUnit: 'HOURS' | 'DAYS';
  durationValue: number;
}

/** Icons that suit each kind of plan, best first (same order the API uses for new plans). */
export function suitedIcons(p: Omit<PlanLike, 'icon'>): PlanIconName[] {
  if (p.type === 'VIP') return ['crown', 'gem', 'star', 'sparkles', 'rocket'];
  if (p.type === 'CONFERENCE') return ['presentation', 'users', 'mic', 'building-2', 'briefcase'];
  if (p.type === 'ADDON') return ['laptop', 'monitor', 'headphones', 'armchair', 'lock', 'key-round'];
  if (p.type === 'BASIC') return ['clock', 'timer', 'hourglass', 'sun', 'calendar-days'];
  if (p.durationUnit === 'HOURS') return ['clock', 'timer', 'hourglass', 'zap', 'coffee'];
  if (p.durationValue <= 1) return ['sun', 'sunrise', 'sunset', 'coffee'];
  return ['calendar-days', 'calendar-range', 'calendar-check', 'calendar', 'calendar-heart'];
}

/** The first suitable icon nobody else is using, else any free one. */
export function freeIcon(p: Omit<PlanLike, 'icon'>, taken: Set<string>): PlanIconName {
  return suitedIcons(p).find((i) => !taken.has(i)) ?? PLAN_ICON_NAMES.find((i) => !taken.has(i)) ?? suitedIcons(p)[0];
}

export function isPlanIcon(name: string | null | undefined): name is PlanIconName {
  return !!name && name in PLAN_ICONS;
}

/**
 * A plan's own icon. Plan snapshots on purchases and sessions carry it too. Unknown or older
 * names (before every plan had its own) fall back to the kind's first icon.
 */
export function PlanIcon({ plan, className }: { plan: PlanLike; className?: string }) {
  const Icon = PLAN_ICONS[isPlanIcon(plan.icon) ? plan.icon : suitedIcons(plan)[0]];
  return <Icon className={cn('size-4 shrink-0', className)} aria-hidden />;
}
