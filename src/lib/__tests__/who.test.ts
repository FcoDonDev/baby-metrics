import {
  lmsAt,
  percentileFromZ,
  PERCENTILE_LINES,
  referenceCurve,
  valueAtZ,
  zScore,
  Z_LINES,
} from '../who';

// Expected values are copied from the WHO expanded z-score tables
// (cdn.who.int, see src/data/who/SOURCES.md). SD columns are published to 3 decimals.
const sd = (ind: Parameters<typeof lmsAt>[0], sex: 'M' | 'F', x: number, z: number) =>
  referenceCurve(ind, sex, z, x, x, 1)[0].y;

describe('lmsAt', () => {
  it('returns published LMS rows', () => {
    expect(lmsAt('wfa', 'M', 0)).toEqual({ L: 0.3487, M: 3.3464, S: 0.14602 });
    expect(lmsAt('lfa', 'F', 365)).toEqual({ L: 1, M: 74.0049, S: 0.03479 });
    expect(lmsAt('wfl', 'M', 80)).toEqual({ L: -0.3521, M: 10.4475, S: 0.08308 });
    expect(lmsAt('wfl', 'F', 110)?.M).toBe(18.3324);
    expect(lmsAt('wfa', 'F', 730)?.M).toBe(11.4741);
  });

  it('interpolates linearly between rows', () => {
    const a = lmsAt('wfl', 'M', 45.0)!;
    const b = lmsAt('wfl', 'M', 45.1)!;
    const mid = lmsAt('wfl', 'M', 45.05)!;
    expect(mid.M).toBeCloseTo((a.M + b.M) / 2, 10);
    expect(mid.S).toBeCloseTo((a.S + b.S) / 2, 10);
    const d = lmsAt('wfa', 'M', 0.5)!;
    expect(d.L).toBeCloseTo((0.3487 + 0.3127) / 2, 10);
  });

  it('returns null outside the table range', () => {
    expect(lmsAt('wfa', 'M', -1)).toBeNull();
    expect(lmsAt('lfa', 'F', 731)).toBeNull();
    expect(lmsAt('wfl', 'F', 44.9)).toBeNull();
    expect(lmsAt('wfl', 'M', 110.1)).toBeNull();
    expect(lmsAt('wfa', 'M', NaN)).toBeNull();
    expect(zScore('wfa', 'M', 731, 10)).toBeNull();
    expect(zScore('wfl', 'M', 40, 2)).toBeNull();
  });
});

describe('valueAtZ / referenceCurve match published SD values', () => {
  it('weight-for-age boys day 0', () => {
    const lms = lmsAt('wfa', 'M', 0)!;
    expect(valueAtZ(lms, 0)).toBeCloseTo(3.3464, 4);
    expect(valueAtZ(lms, 2)).toBeCloseTo(4.419, 2);
    expect(valueAtZ(lms, -3)).toBeCloseTo(2.08, 2);
    expect(sd('wfa', 'M', 0, 3)).toBeCloseTo(5.031, 2);
  });

  it('length-for-age girls day 365', () => {
    const lms = lmsAt('lfa', 'F', 365)!;
    expect(valueAtZ(lms, 0)).toBeCloseTo(74.0049, 4);
    expect(valueAtZ(lms, -2)).toBeCloseTo(68.856, 2);
    expect(valueAtZ(lms, 3)).toBeCloseTo(81.729, 2);
  });

  it('weight-for-length boys 80.0 cm', () => {
    expect(sd('wfl', 'M', 80, 2)).toBeCloseTo(12.399, 2);
    expect(sd('wfl', 'M', 80, -2)).toBeCloseTo(8.89, 2);
  });

  it('uses restricted extrapolation beyond ±3 for wfa/wfl (published SD4 columns)', () => {
    expect(sd('wfa', 'M', 0, 4)).toBeCloseTo(5.642, 2);
    expect(sd('wfa', 'M', 0, -4)).toBeCloseTo(1.701, 2);
    expect(sd('wfa', 'F', 180, -4)).toBeCloseTo(4.419, 2);
    expect(sd('wfl', 'M', 80, 4)).toBeCloseTo(14.724, 2);
    expect(sd('wfl', 'F', 70, 4)).toBeCloseTo(11.908, 2);
  });

  it('returns one point per step within range only', () => {
    const pts = referenceCurve('wfl', 'F', 0, 109.8, 110.5, 0.1);
    expect(pts.map((p) => p.x)).toEqual([109.8, 109.9, 110]);
    expect(referenceCurve('wfa', 'M', 0, 0, 730, 1)).toHaveLength(731);
  });
});

describe('zScore', () => {
  it('is 0 at the median and matches published SD values', () => {
    expect(zScore('wfa', 'M', 0, 3.3464)).toBeCloseTo(0, 6);
    expect(zScore('lfa', 'F', 365, 68.856)).toBeCloseTo(-2, 2);
    expect(zScore('wfl', 'M', 80, 12.399)).toBeCloseTo(2, 2);
    expect(zScore('wfa', 'F', 180, 8.213)).toBeCloseTo(1, 2);
  });

  it('applies the restricted method for z > 3 and z < -3 (wfa/wfl)', () => {
    // Published SD4 / SD4neg values map to ±4.
    expect(zScore('wfa', 'M', 365, 14.7)).toBeCloseTo(4, 2);
    expect(zScore('wfl', 'M', 80, 14.724)).toBeCloseTo(4, 2);
    expect(zScore('wfa', 'M', 0, 1.701)).toBeCloseTo(-4, 2);
    // Differs from the plain LMS formula for skewed weight distributions.
    const lms = lmsAt('wfa', 'M', 365)!;
    const plain = (Math.pow(14.7 / lms.M, lms.L) - 1) / (lms.L * lms.S);
    expect(Math.abs(plain - 4)).toBeGreaterThan(0.05);
  });

  it('length-for-age uses the plain formula beyond ±3', () => {
    const lms = lmsAt('lfa', 'M', 100)!;
    expect(zScore('lfa', 'M', 100, valueAtZ(lms, 4.5))).toBeCloseTo(4.5, 10);
  });

  it('round-trips valueAtZ / referenceCurve → zScore', () => {
    const cases: [Parameters<typeof lmsAt>[0], 'M' | 'F', number][] = [
      ['wfa', 'M', 0],
      ['wfa', 'F', 412],
      ['lfa', 'F', 365],
      ['lfa', 'M', 123.5],
      ['wfl', 'M', 67.3],
      ['wfl', 'F', 101.25],
    ];
    for (const [ind, sex, x] of cases) {
      for (const z of [-5, -3.5, -3, -1.2, 0, 0.7, 2.5, 3, 3.8, 5]) {
        const y = referenceCurve(ind, sex, z, x, x, 1)[0].y;
        expect(zScore(ind, sex, x, y)).toBeCloseTo(z, 8);
        if (Math.abs(z) <= 3) expect(y).toBeCloseTo(valueAtZ(lmsAt(ind, sex, x)!, z), 10);
      }
    }
  });

  it('returns null for non-positive measurements', () => {
    expect(zScore('wfa', 'M', 10, 0)).toBeNull();
  });
});

describe('percentiles', () => {
  it('percentileFromZ', () => {
    expect(percentileFromZ(0)).toBeCloseTo(50, 12);
    expect(percentileFromZ(1.959963984540054)).toBeCloseTo(97.5, 8);
    expect(percentileFromZ(-1)).toBeCloseTo(15.865525393145708, 8);
    expect(percentileFromZ(-40)).toBe(0);
    expect(percentileFromZ(40)).toBe(100);
  });

  it('chart line constants', () => {
    for (const { p, z } of PERCENTILE_LINES) expect(percentileFromZ(z)).toBeCloseTo(p, 8);
    expect(Z_LINES).toEqual([-3, -2, -1, 0, 1, 2, 3]);
  });
});
