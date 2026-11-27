import { lmsAt, valueAtZ, type Indicator, type Point, type Sex } from './who';

export const TREND_POINTS = 3;
export const TREND_WINDOW_DAYS = 28;
export const TREND_MIN_SPAN_DAYS = 14;
export const TREND_HORIZON_DAYS = 60;
const MAX_DAY = 730;
const STEP_DAYS = 5;

/**
 * Dashed projection for age-based indicators. Fits z = a + b·age (least squares)
 * over the most recent points (x = age in days, sorted by date): the shortest tail with at
 * least 3 points that spans ≥28 days (or all points if there are fewer), so dense weigh-ins
 * still yield a ~4-week trend instead of a noisy few-day one. It extends that slope from
 * the last point's own z up to 60 days (clamped to day 730), mapping z back to the measurement
 * with the WHO LMS curve, so the line follows the percentile shape.
 * Returns null for wfl, <2 points, a span <14 days, or no room to project.
 */
export function projection(
  ind: Indicator,
  sex: Sex,
  points: readonly { x: number; z: number }[],
): Point[] | null {
  if (ind === 'wfl') return null;
  const pts = recentTail(points);
  if (pts.length < 2) return null;
  const xs = pts.map((p) => p.x);
  if (Math.max(...xs) - Math.min(...xs) < TREND_MIN_SPAN_DAYS) return null;

  const n = pts.length;
  const mx = xs.reduce((s, x) => s + x, 0) / n;
  const mz = pts.reduce((s, p) => s + p.z, 0) / n;
  let sxx = 0;
  let sxz = 0;
  for (const p of pts) {
    sxx += (p.x - mx) ** 2;
    sxz += (p.x - mx) * (p.z - mz);
  }
  const slope = sxz / sxx;
  const last = pts[n - 1];
  // Anchor at the last measured z so the dashed line starts on the last point.
  const zAt = (x: number) => last.z + slope * (x - last.x);

  const start = last.x;
  const end = Math.min(start + TREND_HORIZON_DAYS, MAX_DAY);
  if (!(end > start)) return null;

  const out: Point[] = [];
  for (let x = start; ; x = Math.min(x + STEP_DAYS, end)) {
    const lms = lmsAt(ind, sex, x);
    if (lms) out.push({ x, y: valueAtZ(lms, zAt(x)) });
    if (x >= end) break;
  }
  return out.length >= 2 ? out : null;
}

/** Shortest tail with ≥TREND_POINTS points spanning ≥TREND_WINDOW_DAYS (or all points). */
function recentTail<T extends { x: number }>(points: readonly T[]): readonly T[] {
  const last = points.length - 1;
  for (let i = last; i >= 0; i--) {
    if (last - i + 1 >= TREND_POINTS && points[last].x - points[i].x >= TREND_WINDOW_DAYS) return points.slice(i);
  }
  return points;
}
