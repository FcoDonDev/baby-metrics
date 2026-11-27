import { projection } from '../trend';
import { lmsAt, valueAtZ, zScore } from '../who';

const zOf = (ind: 'lfa' | 'wfa', x: number, y: number) => zScore(ind, 'F', x, y)!;

describe('projection', () => {
  it('constant z → projection lies on that z curve', () => {
    const pts = [30, 60, 90].map((x) => ({ x, z: 1.2 }));
    const proj = projection('wfa', 'F', pts)!;
    expect(proj[0].x).toBe(90);
    expect(proj[proj.length - 1].x).toBe(150);
    for (const p of proj) {
      expect(zOf('wfa', p.x, p.y)).toBeCloseTo(1.2, 6);
      expect(p.y).toBeCloseTo(valueAtZ(lmsAt('wfa', 'F', p.x)!, 1.2), 9);
    }
  });

  it('follows a linear z trend from the last point', () => {
    // z rises 0.01/day: -1 at day 100, -0.5 at 150, 0 at 200
    const pts = [100, 150, 200].map((x) => ({ x, z: -1 + (x - 100) * 0.01 }));
    const proj = projection('lfa', 'M', pts)!;
    const end = proj[proj.length - 1];
    expect(end.x).toBe(260);
    expect(zScore('lfa', 'M', end.x, end.y)).toBeCloseTo(0.6, 6);
  });

  it('uses only the last 3 points', () => {
    const pts = [
      { x: 10, z: -3 },
      { x: 100, z: 0.5 },
      { x: 130, z: 0.5 },
      { x: 160, z: 0.5 },
    ];
    const proj = projection('wfa', 'M', pts)!;
    expect(zScore('wfa', 'M', proj[proj.length - 1].x, proj[proj.length - 1].y)).toBeCloseTo(0.5, 6);
  });

  it('with dense weigh-ins uses the last ~4 weeks, not just the last 3 points', () => {
    // Every 3 days; z falls 0.01/day for the last 4 weeks, but the last 3 points are flat.
    const pts = [];
    for (let x = 60; x <= 120; x += 3) pts.push({ x, z: x < 92 ? 0 : -(x - 92) * 0.01 });
    pts.push({ x: 123, z: pts[pts.length - 1].z }, { x: 126, z: pts[pts.length - 1].z });
    const proj = projection('wfa', 'M', pts);
    expect(proj).not.toBeNull();
    const end = proj![proj!.length - 1];
    expect(zScore('wfa', 'M', end.x, end.y)!).toBeLessThan(pts[pts.length - 1].z - 0.2);
  });

  it('clamps to day 730', () => {
    const proj = projection('lfa', 'F', [
      { x: 680, z: 0 },
      { x: 710, z: 0 },
    ])!;
    expect(proj[proj.length - 1].x).toBe(730);
  });

  it('returns null when it cannot project', () => {
    expect(projection('wfa', 'F', [])).toBeNull();
    expect(projection('wfa', 'F', [{ x: 30, z: 0 }])).toBeNull();
    expect(projection('wfa', 'F', [{ x: 30, z: 0 }, { x: 43, z: 0 }])).toBeNull();
    expect(projection('wfl', 'F', [{ x: 60, z: 0 }, { x: 70, z: 0 }])).toBeNull();
    expect(projection('lfa', 'F', [{ x: 700, z: 0 }, { x: 730, z: 0 }])).toBeNull();
  });
});
