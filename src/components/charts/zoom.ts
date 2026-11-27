/**
 * Pure zoom/pan math for the fullscreen chart. Viewports are normalized: each axis is a
 * [lo, hi] fraction of the chart's full domain (0 = left/bottom, 1 = right/top), so the
 * same viewport survives a resize/rotation.
 */
export type Range = readonly [number, number];
export type Viewport = { x: Range; y: Range };

export const FULL_RANGE: Range = [0, 1];
export const FULL_VIEWPORT: Viewport = { x: FULL_RANGE, y: FULL_RANGE };
export const MAX_ZOOM = 10;

const EPS = 1e-9;

/** Keep the width within [1/maxZoom, 1] and the range inside [0, 1]. */
export function clampRange([lo, hi]: Range, maxZoom = MAX_ZOOM): Range {
  const w = Math.min(1, Math.max(1 / maxZoom, hi - lo));
  const start = Math.min(1 - w, Math.max(0, lo));
  return [start, start + w];
}

/**
 * Generic pinch/pan step from a gesture's start range: the domain point that was at
 * fraction `startFrac` of the visible width ends up at `curFrac`, with the width divided
 * by `scale` (scale 1 = pure pan). Fractions are of the plot, 0 = left/bottom.
 */
export function transformRange(
  start: Range,
  startFrac: number,
  curFrac: number,
  scale: number,
  maxZoom = MAX_ZOOM,
): Range {
  const w0 = start[1] - start[0];
  const focal = start[0] + startFrac * w0;
  const w = Math.min(1, Math.max(1 / maxZoom, w0 / (scale > 0 ? scale : 1)));
  const lo = focal - curFrac * w;
  return clampRange([lo, lo + w], maxZoom);
}

/** Zoom by `scale` (>1 = in) keeping the point at `frac` of the visible range fixed. */
export const zoomRange = (r: Range, frac: number, scale: number, maxZoom = MAX_ZOOM): Range =>
  transformRange(r, frac, frac, scale, maxZoom);

/** Pan by `deltaFrac` of the visible width (positive = content moves right/up). */
export const panRange = (r: Range, deltaFrac: number): Range => transformRange(r, 0, deltaFrac, 1);

export function isFullRange([lo, hi]: Range): boolean {
  return lo <= EPS && hi >= 1 - EPS;
}

export const isZoomed = (v: Viewport) => !isFullRange(v.x) || !isFullRange(v.y);

/** Map a normalized range onto a concrete domain. */
export function rangeToDomain([lo, hi]: Range, [d0, d1]: readonly [number, number]): [number, number] {
  return [d0 + lo * (d1 - d0), d0 + hi * (d1 - d0)];
}
