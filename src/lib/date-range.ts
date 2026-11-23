import {
  addDays,
  differenceInCalendarDays,
  endOfDay,
  endOfMonth,
  endOfWeek,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
} from "date-fns";

export type PeriodPreset =
  | "today"
  | "yesterday"
  | "this_week"
  | "last_week"
  | "this_month"
  | "last_month"
  | "last_7"
  | "last_30"
  | "last_90"
  | "all"
  | "custom";

export const PERIOD_LABEL: Record<PeriodPreset, string> = {
  today: "Today",
  yesterday: "Yesterday",
  this_week: "This Week",
  last_week: "Last Week",
  this_month: "This Month",
  last_month: "Last Month",
  last_7: "Last 7 days",
  last_30: "Last 30 days",
  last_90: "Last 90 days",
  all: "All time",
  custom: "Custom Range",
};

export interface DateRange {
  start: Date;
  end: Date;
}

const WEEK = { weekStartsOn: 1 as const };

export function resolvePeriod(preset: PeriodPreset, custom?: { from?: Date | undefined; to?: Date | undefined }, now = new Date()): DateRange {
  switch (preset) {
    case "today":
      return { start: startOfDay(now), end: endOfDay(now) };
    case "yesterday": {
      const y = subDays(now, 1);
      return { start: startOfDay(y), end: endOfDay(y) };
    }
    case "this_week":
      return { start: startOfWeek(now, WEEK), end: endOfDay(now) };
    case "last_week": {
      const lw = subWeeks(now, 1);
      return { start: startOfWeek(lw, WEEK), end: endOfWeek(lw, WEEK) };
    }
    case "this_month":
      return { start: startOfMonth(now), end: endOfDay(now) };
    case "last_month": {
      const lm = subMonths(now, 1);
      return { start: startOfMonth(lm), end: endOfMonth(lm) };
    }
    case "last_7":
      return { start: startOfDay(subDays(now, 6)), end: endOfDay(now) };
    case "last_30":
      return { start: startOfDay(subDays(now, 29)), end: endOfDay(now) };
    case "last_90":
      return { start: startOfDay(subDays(now, 89)), end: endOfDay(now) };
    case "all":
      return { start: new Date(2000, 0, 1), end: endOfDay(now) };
    case "custom": {
      const from = custom?.from ?? subDays(now, 29);
      const to = custom?.to ?? from;
      return { start: startOfDay(from), end: endOfDay(to) };
    }
  }
}

/** Same-length window immediately before the given range, for trend comparisons. */
export function previousRange(range: DateRange): DateRange {
  const days = differenceInCalendarDays(range.end, range.start) + 1;
  const end = endOfDay(subDays(range.start, 1));
  const start = startOfDay(subDays(range.start, days));
  return { start, end };
}

export function inRange(iso: string, range: DateRange): boolean {
  const t = new Date(iso).getTime();
  return t >= range.start.getTime() && t <= range.end.getTime();
}

export function rangeDays(range: DateRange): number {
  return differenceInCalendarDays(range.end, range.start) + 1;
}

export function eachDay(range: DateRange): Date[] {
  const out: Date[] = [];
  for (let d = startOfDay(range.start); d <= range.end; d = addDays(d, 1)) out.push(d);
  return out;
}
