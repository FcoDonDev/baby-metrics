/** Timezone-safe conversions between 'YYYY-MM-DD' and Date (local components, never toISOString). */

const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** 'YYYY-MM-DD' -> local Date at midnight; undefined if malformed or not a real calendar date. */
export function ymdToDate(s: string | undefined): Date | undefined {
  const m = s ? YMD_RE.exec(s) : null;
  if (!m) return undefined;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const date = new Date(y, mo - 1, d);
  date.setFullYear(y, mo - 1, d); // years 0-99 would otherwise map to 1900-1999
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return undefined;
  return date;
}

/** Date -> 'YYYY-MM-DD' using local components. */
export function dateToYmd(d: Date): string {
  const p = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${p(d.getFullYear(), 4)}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** 'YYYY-MM-DD' -> 'DD-MM-YYYY' for display; '' if malformed. */
export function formatDisplay(s: string | undefined): string {
  const m = s ? YMD_RE.exec(s) : null;
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
}
