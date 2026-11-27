import { chartPoints, measurementScores } from '../scores';
import type { Child, Measurement } from '../types';
import { zScore } from '../who';

const child: Child = { id: 'c', name: 'A', sex: 'M', birthDate: '2025-01-01' };
const m = (id: string, date: string, weightKg?: number, lengthCm?: number): Measurement => ({
  id,
  childId: 'c',
  date,
  weightKg,
  lengthCm,
});

const ms = [
  m('b', '2025-03-02', 5.5, 58), // day 60
  m('a', '2025-01-01', 3.3, 50), // day 0
  m('c', '2025-02-01', 4.5), // weight only
  m('d', '2025-04-01', undefined, 61), // length only
];

describe('chartPoints', () => {
  it('sorts by date and maps x/y per indicator', () => {
    expect(chartPoints(child, ms, 'wfa').map((p) => [p.id, p.x, p.y])).toEqual([
      ['a', 0, 3.3],
      ['c', 31, 4.5],
      ['b', 60, 5.5],
    ]);
    expect(chartPoints(child, ms, 'lfa').map((p) => [p.id, p.x, p.y])).toEqual([
      ['a', 0, 50],
      ['b', 60, 58],
      ['d', 90, 61],
    ]);
    expect(chartPoints(child, ms, 'wfl').map((p) => [p.id, p.x, p.y])).toEqual([
      ['a', 50, 3.3],
      ['b', 58, 5.5],
    ]);
  });

  it('includes z and percentile', () => {
    const [p] = chartPoints(child, ms, 'wfa');
    expect(p.z).toBeCloseTo(zScore('wfa', 'M', 0, 3.3)!, 10);
    expect(p.percentile).toBeGreaterThan(0);
    expect(p.percentile).toBeLessThan(100);
  });

  it('skips values outside the reference range', () => {
    expect(chartPoints(child, [m('x', '2025-01-01', 2, 40)], 'wfl')).toEqual([]);
    expect(chartPoints(child, [m('x', '2028-01-01', 12)], 'wfa')).toEqual([]);
  });
});

describe('measurementScores', () => {
  it('returns scores for supported indicators only', () => {
    expect(Object.keys(measurementScores(child, ms[0])).sort()).toEqual(['lfa', 'wfa', 'wfl']);
    expect(Object.keys(measurementScores(child, ms[2]))).toEqual(['wfa']);
    expect(measurementScores(child, ms[1]).lfa!.z).toBeCloseTo(zScore('lfa', 'M', 0, 50)!, 10);
  });
});
