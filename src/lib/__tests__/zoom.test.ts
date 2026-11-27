import {
  clampRange,
  FULL_VIEWPORT,
  isFullRange,
  isZoomed,
  MAX_ZOOM,
  panRange,
  rangeToDomain,
  transformRange,
  zoomRange,
} from '@/components/charts/zoom';

const close = (r: readonly [number, number], lo: number, hi: number) => {
  expect(r[0]).toBeCloseTo(lo, 9);
  expect(r[1]).toBeCloseTo(hi, 9);
};

describe('clampRange', () => {
  it('keeps a valid range unchanged', () => close(clampRange([0.2, 0.5]), 0.2, 0.5));
  it('never zooms out beyond the full range', () => close(clampRange([-0.5, 1.5]), 0, 1));
  it('limits zoom to MAX_ZOOM', () => {
    const r = clampRange([0.5, 0.5001]);
    expect(r[1] - r[0]).toBeCloseTo(1 / MAX_ZOOM, 9);
  });
  it('shifts back inside [0, 1] keeping the width', () => {
    close(clampRange([-0.1, 0.2]), 0, 0.3);
    close(clampRange([0.9, 1.2]), 0.7, 1);
  });
});

describe('zoomRange', () => {
  it('keeps the focal point fixed', () => {
    const r = zoomRange([0, 1], 0.25, 2);
    close(r, 0.125, 0.625);
    // Point at 25 % of the view is still the domain point 0.25.
    expect(r[0] + 0.25 * (r[1] - r[0])).toBeCloseTo(0.25, 9);
  });
  it('zooming out past 1x snaps to the full range', () => close(zoomRange([0.3, 0.5], 0.5, 0.01), 0, 1));
  it('zooming in caps at MAX_ZOOM around the focal point', () => {
    const r = zoomRange([0, 1], 0.5, 1000);
    close(r, 0.45, 0.55);
  });
  it('clamps at the edges', () => close(zoomRange([0, 0.5], 0, 0.5), 0, 1));
  it('zooming at the right edge stays inside', () => close(zoomRange([0, 1], 1, 4), 0.75, 1));
});

describe('panRange', () => {
  it('moves the window opposite to the drag', () => close(panRange([0.4, 0.6], 0.5), 0.3, 0.5));
  it('cannot pan outside the data range', () => {
    close(panRange([0.4, 0.6], 10), 0, 0.2);
    close(panRange([0.4, 0.6], -10), 0.8, 1);
  });
  it('does nothing at 1x', () => close(panRange([0, 1], 0.3), 0, 1));
});

describe('transformRange (pinch)', () => {
  it('zooms and follows the moving focal point', () => {
    // Fingers start around 50 % and move to 75 % while spreading 2x.
    const r = transformRange([0, 1], 0.5, 0.75, 2);
    close(r, 0.125, 0.625);
    // Domain point 0.5 sits at 75 % of the new view.
    expect((0.5 - r[0]) / (r[1] - r[0])).toBeCloseTo(0.75, 9);
  });
  it('ignores a non-positive scale', () => close(transformRange([0.2, 0.4], 0.5, 0.5, 0), 0.2, 0.4));
});

describe('helpers', () => {
  it('isFullRange / isZoomed', () => {
    expect(isFullRange([0, 1])).toBe(true);
    expect(isFullRange([0, 0.9])).toBe(false);
    expect(isZoomed(FULL_VIEWPORT)).toBe(false);
    expect(isZoomed({ x: [0, 1], y: [0.1, 0.6] })).toBe(true);
  });
  it('rangeToDomain', () => {
    expect(rangeToDomain([0.5, 1], [0, 730])).toEqual([365, 730]);
    expect(rangeToDomain([0, 1], [45, 110])).toEqual([45, 110]);
  });
});
