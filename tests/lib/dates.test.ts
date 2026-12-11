import { describe, it, expect } from 'vitest';
import { APP_TIME_ZONE, dateInTimeZone, formatDayMonth, weekdayOf } from '@/lib/dates';

describe('dateInTimeZone ("hoje" no fuso do dono, P1)', () => {
  it('à noite em São Paulo ainda é o mesmo dia, embora em UTC já seja o seguinte', () => {
    expect(dateInTimeZone(new Date('2026-12-08T02:30:00Z'), 'America/Sao_Paulo')).toBe('2026-12-07');
  });

  it('o dia vira à meia-noite de São Paulo (03:00 em UTC)', () => {
    expect(dateInTimeZone(new Date('2026-12-08T03:00:00Z'), APP_TIME_ZONE)).toBe('2026-12-08');
  });
});

describe('weekdayOf', () => {
  it('segue o contrato do scheduler: 0 = domingo ... 6 = sábado', () => {
    expect(weekdayOf('2026-12-08')).toBe(2);
  });
});

describe('formatDayMonth', () => {
  it('escreve a data como dia/mês', () => {
    expect(formatDayMonth('2026-12-20')).toBe('20/12');
  });
});
