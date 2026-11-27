import { ageInDays } from './age';
import type { Child, Measurement } from './types';
import { percentileFromZ, zScore, type Indicator } from './who';

export type Score = { z: number; percentile: number };

export type ChartPoint = {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  /** lfa/wfa: age in days; wfl: length in cm */
  x: number;
  /** lfa: length cm; wfa/wfl: weight kg */
  y: number;
  z: number;
  percentile: number;
};

function xy(child: Child, m: Measurement, ind: Indicator): { x: number; y: number } | null {
  switch (ind) {
    case 'lfa':
      return m.lengthCm == null ? null : { x: ageInDays(child.birthDate, m.date), y: m.lengthCm };
    case 'wfa':
      return m.weightKg == null ? null : { x: ageInDays(child.birthDate, m.date), y: m.weightKg };
    case 'wfl':
      return m.lengthCm == null || m.weightKg == null ? null : { x: m.lengthCm, y: m.weightKg };
  }
}

function score(child: Child, m: Measurement, ind: Indicator): (Score & { x: number; y: number }) | null {
  const p = xy(child, m, ind);
  if (!p) return null;
  const z = zScore(ind, child.sex, p.x, p.y);
  if (z == null) return null;
  return { ...p, z, percentile: percentileFromZ(z) };
}

/** Plottable points for an indicator, sorted by date. Skips missing fields and out-of-range values. */
export function chartPoints(child: Child, measurements: Measurement[], ind: Indicator): ChartPoint[] {
  const out: ChartPoint[] = [];
  for (const m of measurements) {
    const s = score(child, m, ind);
    if (s) out.push({ id: m.id, date: m.date, ...s });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** z-score and percentile for every indicator a measurement supports. */
export function measurementScores(
  child: Child,
  m: Measurement,
): Partial<Record<Indicator, Score>> {
  const out: Partial<Record<Indicator, Score>> = {};
  for (const ind of ['lfa', 'wfa', 'wfl'] as const) {
    const s = score(child, m, ind);
    if (s) out[ind] = { z: s.z, percentile: s.percentile };
  }
  return out;
}
