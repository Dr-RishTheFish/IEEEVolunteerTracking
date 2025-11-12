import { describe, expect, it } from 'vitest';
import { computeDurationMinutes, hasOverlap, roundToFiveMinutes } from '@/lib/time';

describe('computeDurationMinutes', () => {
  it('computes overnight durations', () => {
    const start = new Date('2024-03-09T22:00:00Z');
    const end = new Date('2024-03-10T02:30:00Z');
    expect(computeDurationMinutes(start, end)).toBe(270);
  });

  it('throws when end is before start', () => {
    const start = new Date('2024-01-01T10:00:00Z');
    const end = new Date('2024-01-01T09:00:00Z');
    expect(() => computeDurationMinutes(start, end)).toThrow();
  });
});

describe('hasOverlap', () => {
  it('detects overlapping entries', () => {
    const entry = { id: '1', start: new Date('2024-01-01T10:00:00Z'), end: new Date('2024-01-01T11:00:00Z') };
    const others = [
      { id: '2', start: new Date('2024-01-01T10:30:00Z'), end: new Date('2024-01-01T11:30:00Z') }
    ];
    expect(hasOverlap(entry, others)).toBe(true);
  });

  it('ignores non-overlapping entries', () => {
    const entry = { id: '1', start: new Date('2024-01-01T10:00:00Z'), end: new Date('2024-01-01T11:00:00Z') };
    const others = [
      { id: '2', start: new Date('2024-01-01T11:01:00Z'), end: new Date('2024-01-01T12:00:00Z') }
    ];
    expect(hasOverlap(entry, others)).toBe(false);
  });
});

describe('roundToFiveMinutes', () => {
  it('rounds to nearest 5 minutes', () => {
    const date = new Date('2024-01-01T10:02:30Z');
    expect(roundToFiveMinutes(date).toISOString()).toBe('2024-01-01T10:05:00.000Z');
  });
});
