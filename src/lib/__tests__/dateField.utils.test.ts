import { dateToYmd, formatDisplay, ymdToDate } from '../../components/dateField.utils';

describe('dateField.utils', () => {
  it('parses to local midnight components', () => {
    const d = ymdToDate('2025-03-09')!;
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2025, 2, 9, 0]);
  });

  it('round-trips every day of a leap year (DST-safe)', () => {
    for (let t = new Date(2024, 0, 1); t.getFullYear() === 2024; t.setDate(t.getDate() + 1)) {
      const s = dateToYmd(t);
      expect(dateToYmd(ymdToDate(s)!)).toBe(s);
    }
  });

  it('formats a late-evening local time without shifting the day', () => {
    expect(dateToYmd(new Date(2025, 11, 31, 23, 59))).toBe('2025-12-31');
    expect(dateToYmd(new Date(2025, 0, 1, 0, 1))).toBe('2025-01-01');
  });

  it('rejects malformed or impossible dates', () => {
    expect(ymdToDate('')).toBeUndefined();
    expect(ymdToDate(undefined)).toBeUndefined();
    expect(ymdToDate('2025-02-30')).toBeUndefined();
    expect(ymdToDate('2025-2-3')).toBeUndefined();
    expect(ymdToDate('2023-02-29')).toBeUndefined();
    expect(ymdToDate('2024-02-29')).toBeDefined();
  });

  it('formats for display as DD-MM-YYYY', () => {
    expect(formatDisplay('2025-01-31')).toBe('31-01-2025');
    expect(formatDisplay('xx')).toBe('');
  });
});
