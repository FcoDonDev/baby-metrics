// WHO Child Growth Standards (2006) — LMS lookup and z-score math.
// Methodology: WHO Multicentre Growth Reference Study Group (2006), and the
// WHO Anthro "restricted application of the LMS method" for weight-based
// indicators beyond ±3 SD.
import lfaBoys from '../data/who/lfa-boys.json';
import lfaGirls from '../data/who/lfa-girls.json';
import wfaBoys from '../data/who/wfa-boys.json';
import wfaGirls from '../data/who/wfa-girls.json';
import wflBoys from '../data/who/wfl-boys.json';
import wflGirls from '../data/who/wfl-girls.json';

/** lfa: length-for-age (x = days), wfa: weight-for-age (x = days), wfl: weight-for-length (x = cm). */
export type Indicator = 'lfa' | 'wfa' | 'wfl';
export type Sex = 'M' | 'F';
export type LMS = { L: number; M: number; S: number };
export type Point = { x: number; y: number };

type Row = readonly number[]; // [x, L, M, S]
type Table = { rows: readonly Row[]; x0: number; step: number };

function table(rows: readonly Row[], step: number): Table {
  return { rows, x0: rows[0][0], step };
}

const TABLES: Record<Indicator, Record<Sex, Table>> = {
  lfa: { M: table(lfaBoys, 1), F: table(lfaGirls, 1) },
  wfa: { M: table(wfaBoys, 1), F: table(wfaGirls, 1) },
  wfl: { M: table(wflBoys, 0.1), F: table(wflGirls, 0.1) },
};

const EPS = 1e-9;

/** LMS parameters at x (exact row, or linear interpolation between rows); null outside the table. */
export function lmsAt(ind: Indicator, sex: Sex, x: number): LMS | null {
  const { rows, x0, step } = TABLES[ind][sex];
  if (!Number.isFinite(x)) return null;
  const pos = (x - x0) / step;
  const last = rows.length - 1;
  if (pos < -EPS || pos > last + EPS) return null;
  const nearest = Math.round(pos);
  if (Math.abs(pos - nearest) < EPS) {
    const r = rows[nearest];
    return { L: r[1], M: r[2], S: r[3] };
  }
  const i = Math.floor(pos);
  const t = pos - i;
  const a = rows[i];
  const b = rows[i + 1];
  return {
    L: a[1] + (b[1] - a[1]) * t,
    M: a[2] + (b[2] - a[2]) * t,
    S: a[3] + (b[3] - a[3]) * t,
  };
}

/** Measurement at z-score z (plain LMS inverse): X = M·(1+L·S·z)^(1/L). */
export function valueAtZ(lms: LMS, z: number): number {
  const { L, M, S } = lms;
  if (Math.abs(L) < 1e-7) return M * Math.exp(S * z);
  return M * Math.pow(1 + L * S * z, 1 / L);
}

function plainZ(lms: LMS, value: number): number {
  const { L, M, S } = lms;
  if (Math.abs(L) < 1e-7) return Math.log(value / M) / S;
  return (Math.pow(value / M, L) - 1) / (L * S);
}

const restricted = (ind: Indicator) => ind !== 'lfa';

/** z-score of a measurement; wfa/wfl use the WHO restricted LMS beyond ±3. Null outside table range. */
export function zScore(ind: Indicator, sex: Sex, x: number, value: number): number | null {
  const lms = lmsAt(ind, sex, x);
  if (!lms || !(value > 0)) return null;
  const z = plainZ(lms, value);
  if (!restricted(ind)) return z;
  if (z > 3) {
    const sd3 = valueAtZ(lms, 3);
    return 3 + (value - sd3) / (sd3 - valueAtZ(lms, 2));
  }
  if (z < -3) {
    const sd3 = valueAtZ(lms, -3);
    return -3 + (value - sd3) / (valueAtZ(lms, -2) - sd3);
  }
  return z;
}

function measurementAtZ(ind: Indicator, lms: LMS, z: number): number {
  if (!restricted(ind) || Math.abs(z) <= 3) return valueAtZ(lms, z);
  const sign = z > 0 ? 1 : -1;
  const sd3 = valueAtZ(lms, 3 * sign);
  const sd23 = Math.abs(sd3 - valueAtZ(lms, 2 * sign));
  return sd3 + (z - 3 * sign) * sd23;
}

/** Points {x, y} of the reference line for z, from `from` to `to` (inclusive) every `step`. */
export function referenceCurve(
  ind: Indicator,
  sex: Sex,
  z: number,
  from: number,
  to: number,
  step: number,
): Point[] {
  const out: Point[] = [];
  if (!(step > 0)) return out;
  const n = Math.floor((to - from) / step + EPS);
  for (let i = 0; i <= n; i++) {
    const x = Math.round((from + i * step) * 1e6) / 1e6;
    const lms = lmsAt(ind, sex, x);
    if (lms) out.push({ x, y: measurementAtZ(ind, lms, z) });
  }
  return out;
}

// Standard normal CDF, Hart (1968) / West (2005) double-precision algorithm.
function normalCdf(z: number): number {
  const x = Math.abs(z);
  let c: number;
  if (x > 37) {
    c = 0;
  } else {
    const e = Math.exp((-x * x) / 2);
    if (x < 7.07106781186547) {
      let n = 3.52624965998911e-2 * x + 0.700383064443688;
      n = n * x + 6.37396220353165;
      n = n * x + 33.912866078383;
      n = n * x + 112.079291497871;
      n = n * x + 221.213596169931;
      n = n * x + 220.206867912376;
      let d = 8.83883476483184e-2 * x + 1.75566716318264;
      d = d * x + 16.064177579207;
      d = d * x + 86.7807322029461;
      d = d * x + 296.564248779674;
      d = d * x + 637.333633378831;
      d = d * x + 793.826512519948;
      d = d * x + 440.413735824752;
      c = (e * n) / d;
    } else {
      let d = x + 0.65;
      d = x + 4 / d;
      d = x + 3 / d;
      d = x + 2 / d;
      d = x + 1 / d;
      c = e / d / 2.506628274631;
    }
  }
  return z > 0 ? 1 - c : c;
}

/** Percentile (0–100) for a z-score. */
export function percentileFromZ(z: number): number {
  return normalCdf(z) * 100;
}

/** Percentile lines drawn on charts, with their z-scores. */
export const PERCENTILE_LINES = [
  { p: 3, z: -1.880793608151251 },
  { p: 15, z: -1.0364333894937898 },
  { p: 50, z: 0 },
  { p: 85, z: 1.0364333894937898 },
  { p: 97, z: 1.880793608151251 },
] as const;

/** z-score lines drawn on charts. */
export const Z_LINES = [-3, -2, -1, 0, 1, 2, 3] as const;
