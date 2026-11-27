import { ageInDays, ageInMonths, formatAge } from '../age';

describe('age', () => {
  it('computes calendar-day difference', () => {
    expect(ageInDays('2024-01-01', '2024-01-01')).toBe(0);
    expect(ageInDays('2024-01-01', '2024-03-01')).toBe(60); // leap year
    expect(ageInDays('2023-12-31', '2024-01-01')).toBe(1);
  });
  it('converts to months', () => {
    expect(ageInMonths(30.4375 * 2)).toBeCloseTo(2);
  });
  it('formats in Spanish units', () => {
    expect(formatAge(0)).toBe('0 m 0 d');
    expect(formatAge(Math.round(3 * 30.4375) + 12)).toBe('3 m 12 d');
  });
});
