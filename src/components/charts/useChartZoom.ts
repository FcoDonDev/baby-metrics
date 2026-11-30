import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import {
  type GestureResponderEvent,
  type LayoutChangeEvent,
  PanResponder,
  Platform,
  type View,
  type ViewStyle,
} from 'react-native';

import { CHART_MARGIN as M } from './GrowthChart';
import { FULL_VIEWPORT, isZoomed, panRange, transformRange, type Viewport, zoomRange } from './zoom';

/** Movement (px) before a one-finger drag on a zoomed chart becomes a pan instead of a tap. */
const PAN_SLOP = 6;
/** Wheel delta (px) → zoom factor exponent. */
const WHEEL_SPEED = 0.002;

type Pt = { x: number; y: number };
type Gesture = { n: 1 | 2; start: Viewport; at: Pt; dist: number };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Page coordinates of the first two touches (mouse on web: the pointer itself). */
function touchesOf(e: GestureResponderEvent): Pt[] {
  const ts = e.nativeEvent.touches;
  if (ts && ts.length > 0) return ts.slice(0, 2).map((t) => ({ x: t.pageX, y: t.pageY }));
  return [{ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }];
}

/**
 * Pinch/pan/wheel zoom for a GrowthChart filling the view that receives `viewProps`.
 * Only claims the responder on movement (two fingers, or one finger once zoomed), so taps
 * still reach the chart's point targets and background.
 */
export function useChartZoom() {
  const [viewport, setViewportState] = useState<Viewport>(FULL_VIEWPORT);
  const vp = useRef(viewport);
  const setViewport = useCallback((v: Viewport) => {
    vp.current = v;
    setViewportState(v);
  }, []);
  const reset = useCallback(() => setViewport(FULL_VIEWPORT), [setViewport]);

  const [node, setNode] = useState<ComponentRef<typeof View> | null>(null);
  // Size and page position of the chart view, to map touches to plot fractions.
  const box = useRef({ w: 0, h: 0, x: 0, y: 0 });
  const gesture = useRef<Gesture | null>(null);
  const suppressClick = useRef(false);

  const measure = useCallback(() => {
    node?.measure((_x, _y, w, h, pageX, pageY) => {
      if ([w, h, pageX, pageY].every(Number.isFinite)) box.current = { w, h, x: pageX, y: pageY };
    });
  }, [node]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    box.current = { ...box.current, w: width, h: height };
    measure();
  };

  // The refs below are only read inside gesture callbacks, never during render.
  // eslint-disable-next-line react-hooks/refs
  const [responder] = useState(() => {
    const plot = () => ({
      w: Math.max(1, box.current.w - M.left - M.right),
      h: Math.max(1, box.current.h - M.top - M.bottom),
    });
    // Fraction of the plot (0 = left / bottom) under a page point.
    const frac = (p: Pt) => ({
      fx: (p.x - box.current.x - M.left) / plot().w,
      fy: (box.current.h - M.bottom - (p.y - box.current.y)) / plot().h,
    });
    const summarize = (ts: Pt[]): { at: Pt; dist: number } =>
      ts.length >= 2
        ? {
            at: { x: (ts[0].x + ts[1].x) / 2, y: (ts[0].y + ts[1].y) / 2 },
            dist: Math.hypot(ts[0].x - ts[1].x, ts[0].y - ts[1].y),
          }
        : { at: ts[0], dist: 0 };
    const baseline = (ts: Pt[]) => {
      gesture.current = { n: ts.length >= 2 ? 2 : 1, start: vp.current, ...summarize(ts) };
    };
    const end = () => {
      gesture.current = null;
      if (Platform.OS === 'web') {
        // A mouse drag still ends in a DOM click (RN Web's Pressable fires onPress from it).
        suppressClick.current = true;
        setTimeout(() => (suppressClick.current = false), 0);
      }
    };

    const move = (e: GestureResponderEvent) => {
      const ts = touchesOf(e);
      const g = gesture.current;
      // Finger added/lifted: restart from the current viewport so nothing jumps.
      if (!g || (ts.length >= 2 ? 2 : 1) !== g.n) return baseline(ts);
      const cur = summarize(ts);
      if (g.n === 2) {
        const scale = g.dist > 0 ? cur.dist / g.dist : 1;
        const a = frac(g.at);
        const b = frac(cur.at);
        setViewport({
          x: transformRange(g.start.x, a.fx, b.fx, scale),
          y: transformRange(g.start.y, a.fy, b.fy, scale),
        });
      } else {
        const { w, h } = plot();
        setViewport({
          x: panRange(g.start.x, (cur.at.x - g.at.x) / w),
          y: panRange(g.start.y, -(cur.at.y - g.at.y) / h),
        });
      }
    };

    let slop: Pt = { x: 0, y: 0 };
    return PanResponder.create({
      // Never on start: taps must reach the Pressables underneath.
      onMoveShouldSetPanResponderCapture: (_e, gs) => {
        const claim = gs.numberActiveTouches >= 2 || (isZoomed(vp.current) && Math.hypot(gs.dx, gs.dy) > PAN_SLOP);
        // Grant resets dx/dy, so remember how far the finger already moved.
        if (claim) slop = { x: gs.dx, y: gs.dy };
        return claim;
      },
      onPanResponderGrant: (e) => {
        const ts = touchesOf(e);
        // A one-finger pan starts where the finger went down, not where the slop was crossed.
        if (ts.length === 1) ts[0] = { x: ts[0].x - slop.x, y: ts[0].y - slop.y };
        baseline(ts);
        move(e);
      },
      onPanResponderMove: move,
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: end,
      onPanResponderTerminate: end,
    });
  });

  // Web: wheel / trackpad zoom around the cursor; swallow the click that ends a mouse drag.
  useEffect(() => {
    if (Platform.OS !== 'web' || !node) return;
    const el = node as unknown as HTMLElement;
    if (typeof el.addEventListener !== 'function') return;
    // iOS Safari: its own gesture events would still page-zoom (touch-action is set via `style`).
    const preventGesture = (e: Event) => e.preventDefault();
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const fx = clamp01((e.clientX - r.left - M.left) / Math.max(1, r.width - M.left - M.right));
      const fy = clamp01((r.height - M.bottom - (e.clientY - r.top)) / Math.max(1, r.height - M.top - M.bottom));
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * r.height : e.deltaY;
      const scale = Math.exp(-dy * WHEEL_SPEED);
      setViewport({ x: zoomRange(vp.current.x, fx, scale), y: zoomRange(vp.current.y, fy, scale) });
    };
    const onClick = (e: MouseEvent) => {
      if (!suppressClick.current) return;
      e.stopPropagation();
      e.preventDefault();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('click', onClick, true);
    el.addEventListener('gesturestart', preventGesture);
    el.addEventListener('gesturechange', preventGesture);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('click', onClick, true);
      el.removeEventListener('gesturestart', preventGesture);
      el.removeEventListener('gesturechange', preventGesture);
    };
  }, [node, setViewport]);

  return {
    viewport,
    zoomed: isZoomed(viewport),
    reset,
    /** Spread onto the View that wraps the (filling) GrowthChart. */
    viewProps: {
      ref: setNode,
      onLayout,
      ...responder.panHandlers,
      // Refresh the page position at the start of each gesture (layout may have moved).
      onTouchStart: measure,
    },
    /**
     * Web: merge into the wrapper's style. Mobile browsers otherwise keep pinch (page zoom),
     * drag (scroll) and double-tap (zoom) for themselves and cancel the touches before the
     * PanResponder sees them.
     */
    webStyle: (Platform.OS === 'web' ? { touchAction: 'none' } : null) as ViewStyle | null,
  };
}
