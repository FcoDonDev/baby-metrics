const MS_PER_DAY = 86_400_000;
export const DAYS_PER_MONTH = 30.4375;

function parseUTC(ymd: string): number {
  const [y, m, d] = ymd.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Calendar-day difference between two YYYY-MM-DD dates (timezone-safe). */
export function ageInDays(birthDate: string, date: string): number {
  return Math.round((parseUTC(date) - parseUTC(birthDate)) / MS_PER_DAY);
}

export function ageInMonths(days: number): number {
  return days / DAYS_PER_MONTH;
}

/** e.g. "3 m 12 d" */
export function formatAge(days: number): string {
  const months = Math.floor(days / DAYS_PER_MONTH);
  const rest = Math.round(days - months * DAYS_PER_MONTH);
  return `${months} m ${rest} d`;
}
