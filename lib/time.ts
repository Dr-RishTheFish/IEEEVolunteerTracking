import { isBefore, isEqual, isWithinInterval } from 'date-fns';

export function computeDurationMinutes(start: Date, end: Date): number {
  if (isBefore(end, start) || isEqual(end, start)) {
    throw new Error('End must be after start');
  }
  const diffMs = end.getTime() - start.getTime();
  const minutes = Math.ceil(diffMs / (1000 * 60));
  return Math.max(1, minutes);
}

export type TimeEntryLike = {
  id?: string;
  start: Date;
  end?: Date | null;
};

export function hasOverlap(entry: TimeEntryLike, others: TimeEntryLike[]): boolean {
  return others.some((other) => {
    if (!other.end || !entry.end) {
      return false;
    }
    const interval = { start: other.start, end: other.end } as const;
    return (
      isWithinInterval(entry.start, interval) ||
      isWithinInterval(entry.end, interval) ||
      (isBefore(entry.start, other.start) && isBefore(other.end, entry.end))
    );
  });
}

export function roundToFiveMinutes(date: Date): Date {
  const ms = 1000 * 60 * 5;
  return new Date(Math.round(date.getTime() / ms) * ms);
}
