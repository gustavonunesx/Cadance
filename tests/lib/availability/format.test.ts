import { describe, it, expect } from 'vitest';
import { formatDuration } from '@/lib/availability/format';

describe('formatDuration', () => {
  it.each([
    { minutes: 0, text: '—' },
    { minutes: 30, text: '30 min' },
    { minutes: 40, text: '40 min' },
    { minutes: 45, text: '45 min' },
    { minutes: 60, text: '1h' },
    { minutes: 65, text: '1h05' },
    { minutes: 90, text: '1h30' },
    { minutes: 120, text: '2h' },
    { minutes: 720, text: '12h' },
    { minutes: 1440, text: '24h' },
  ])('$minutes min => $text', ({ minutes, text }) => {
    expect(formatDuration(minutes)).toBe(text);
  });
});
