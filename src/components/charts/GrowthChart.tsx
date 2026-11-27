import { scaleLinear } from 'd3-scale';
import { area, curveLinear, curveMonotoneX, line } from 'd3-shape';
import { useId, useMemo, useRef, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { DAYS_PER_MONTH, formatAge } from '@/lib/age';
import type { ChartPoint } from '@/lib/scores';
import { projection } from '@/lib/trend';
import {
  type Indicator,
  type Point,
  PERCENTILE_LINES,
  referenceCurve,
  type Sex,
  Z_LINES,
} from '@/lib/who';

import { formatDate, formatPercentile, formatValue, formatZ } from './format';
import { type ChartTokens, useChartTokens } from './tokens';
import { isZoomed, rangeToDomain, type Viewport } from './zoom';

export type ChartMode = 'percentile' | 'z';
export type GrowthChartProps = {
  indicator: Indicator;
  sex: Sex;
  /** From chartPoints(); sorted by date. */
  points: ChartPoint[];
  mode: ChartMode;
  /** Fill the parent (width and height from layout) instead of a full-width 4:3 box. */
  fill?: boolean;
  /**
   * Visible part of the full domain, normalized per axis (see zoom.ts). When set, the plot is
   * clipped, ticks adapt to the visible range and only visible points are tappable.
   * When absent the chart shows the full domain exactly as before.
   */
  viewport?: Viewport;
  /** Called on a double tap on the chart background (not on a point). */
  onBackgroundDoubleTap?: () => void;
};

const ASPECT = 4 / 3;
const M = { top: 28, right: 34, bottom: 34, left: 38 };
/** Plot margins, for callers that map touches to plot fractions. */
export const CHART_MARGIN = M;
const HIT_R = 16;
const DOT_R = 4;
const DOUBLE_TAP_MS = 300;
/** Samples per reference curve over the visible x-range when zoomed. */
const ZOOM_SAMPLES = 200;
/** With a viewport, use a finer tick step while ticks stay at least this far apart (px). */
const REFINE_GAP = 40;

type Spec = {
  xDomain: [number, number];
  refStep: number;
  xTicks: number[];
  /** Candidate tick steps (x units), coarse to fine, used with a viewport. */
  tickSteps: number[];
  xTickLabel: (x: number) => string;
  xTitle: string;
  yTitle: string;
  unit: 'cm' | 'kg';
};

const MONTH_TICKS = Array.from({ length: 13 }, (_, i) => i * 2 * DAYS_PER_MONTH);
const MONTH_STEPS = [2, 1, 0.5].map((m) => m * DAYS_PER_MONTH);

/** Up to 2 decimals, decimal comma ("3,5"); integers unchanged. */
const fmtNum = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');

const SPECS: Record<Indicator, Spec> = {
  lfa: {
    xDomain: [0, 730],
    refStep: 5,
    xTicks: MONTH_TICKS,
    tickSteps: MONTH_STEPS,
    xTickLabel: (d) => fmtNum(d / DAYS_PER_MONTH),
    xTitle: 'Edad (meses)',
    yTitle: 'Talla (cm)',
    unit: 'cm',
  },
  wfa: {
    xDomain: [0, 730],
    refStep: 5,
    xTicks: MONTH_TICKS,
    tickSteps: MONTH_STEPS,
    xTickLabel: (d) => fmtNum(d / DAYS_PER_MONTH),
    xTitle: 'Edad (meses)',
    yTitle: 'Peso (kg)',
    unit: 'kg',
  },
  wfl: {
    xDomain: [45, 110],
    refStep: 0.5,
    xTicks: Array.from({ length: 14 }, (_, i) => 45 + i * 5),
    tickSteps: [5, 2, 1, 0.5],
    xTickLabel: fmtNum,
    xTitle: 'Talla (cm)',
    yTitle: 'Peso (kg)',
    unit: 'kg',
  },
};

type RefLine = { key: string; label: string; main: boolean; pts: Point[] };

function refLines(
  ind: Indicator,
  sex: Sex,
  mode: ChartMode,
  [from, to]: readonly [number, number] = SPECS[ind].xDomain,
  step = SPECS[ind].refStep,
): RefLine[] {
  const defs =
    mode === 'percentile'
      ? PERCENTILE_LINES.map((l) => ({ z: l.z, label: `P${l.p}` }))
      : Z_LINES.map((z) => ({ z, label: z > 0 ? `+${z}` : z < 0 ? `−${-z}` : '0' }));
  return defs.map((d) => ({
    key: d.label,
    label: d.label,
    main: d.z === 0,
    pts: referenceCurve(ind, sex, d.z, from, to, step),
  }));
}

const isNonDecreasing = (pts: readonly { x: number }[]) =>
  pts.every((p, i) => i === 0 || p.x >= pts[i - 1].x);

/** Keep every n-th tick so labels are at least `minGap` px apart. */
function thinTicks(ticks: number[], span: number, minGap: number): number[] {
  const every = Math.max(1, Math.ceil(minGap / (span / Math.max(1, ticks.length - 1))));
  return ticks.filter((_, i) => i % every === 0);
}

/**
 * Ticks for a (possibly zoomed) visible range: the finest candidate step that keeps
 * REFINE_GAP px between ticks, thinned on multiples of the step so they don't jump while panning.
 */
function rangeTicks(steps: number[], [a, b]: readonly [number, number], plotW: number, minGap: number): number[] {
  const pxPerUnit = plotW / (b - a);
  let step = steps[0];
  for (const st of steps) {
    if (st * pxPerUnit >= REFINE_GAP) step = st;
    else break;
  }
  const every = Math.max(1, Math.ceil(minGap / (step * pxPerUnit)));
  const out: number[] = [];
  // Small tolerance so e.g. 24 months (730.5 d) still labels the 730-day edge.
  const tol = step * 0.02;
  for (let k = Math.ceil((a - tol) / step); k * step <= b + tol; k++) {
    if (k % every === 0) out.push(k * step);
  }
  return out;
}

const inside = (v: number, [a, b]: readonly [number, number]) => {
  const eps = (b - a) * 1e-6;
  return v >= a - eps && v <= b + eps;
};

export function GrowthChart({
  indicator,
  sex,
  points,
  mode,
  fill = false,
  viewport,
  onBackgroundDoubleTap,
}: GrowthChartProps) {
  const t = useChartTokens();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const lastBgTap = useRef(0);
  const clipId = `plot${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const spec = SPECS[indicator];
  const width = size.w;
  const height = fill ? size.h : width / ASPECT;

  const fullLines = useMemo(() => refLines(indicator, sex, mode), [indicator, sex, mode]);
  const proj = useMemo(() => projection(indicator, sex, points), [indicator, sex, points]);

  // Full y domain (niced) from the outer reference lines + data; zooming picks a part of it.
  const fullY = useMemo(() => {
    const ys = [
      ...fullLines[0].pts.map((p) => p.y),
      ...fullLines[fullLines.length - 1].pts.map((p) => p.y),
      ...points.map((p) => p.y),
      ...(proj ?? []).map((p) => p.y),
    ];
    return scaleLinear()
      .domain([Math.min(...ys), Math.max(...ys)])
      .nice()
      .domain() as [number, number];
  }, [fullLines, points, proj]);

  const zoomed = viewport != null && isZoomed(viewport);
  const [x0, x1] = viewport ? rangeToDomain(viewport.x, spec.xDomain) : spec.xDomain;
  const [y0, y1] = viewport ? rangeToDomain(viewport.y, fullY) : fullY;

  // Zoomed: sample the curves only over the visible x-range, ending exactly at its edges.
  const lines = useMemo(
    () => (zoomed ? refLines(indicator, sex, mode, [x0, x1], (x1 - x0) / ZOOM_SAMPLES) : fullLines),
    [zoomed, indicator, sex, mode, x0, x1, fullLines],
  );

  const geo = useMemo(() => {
    const plotW = width - M.left - M.right;
    const plotH = height - M.top - M.bottom;
    if (plotW <= 0 || plotH <= 0) return null;
    const lo = lines[0].pts;
    const hi = lines[lines.length - 1].pts;
    const x = scaleLinear().domain([x0, x1]).range([M.left, width - M.right]);
    const y = scaleLinear().domain([y0, y1]).range([height - M.bottom, M.top]);
    const visible = (p: Point) => !viewport || (inside(p.x, [x0, x1]) && inside(p.y, [y0, y1]));

    const path = line<Point>()
      .x((p) => x(p.x))
      .y((p) => y(p.y));
    const band = area<number>()
      .x((i) => x(lo[i].x))
      .y0((i) => y(lo[i].y))
      .y1((i) => y(hi[i].y))(lo.map((_, i) => i));
    const childCurve = isNonDecreasing(points) ? curveMonotoneX : curveLinear;
    return {
      x,
      y,
      // Fixed-size chart keeps its 6 ticks; a filled one scales with its height.
      yTicks: y.ticks(fill ? Math.max(3, Math.min(12, Math.round(plotH / 45))) : 6),
      xTicks: viewport ? rangeTicks(spec.tickSteps, [x0, x1], plotW, 16) : thinTicks(spec.xTicks, plotW, 16),
      band,
      refs: lines.map((l) => {
        const end = l.pts[l.pts.length - 1];
        let labelPos: { x: number; y: number; anchor: 'start' | 'end' } | null = {
          x: x(end.x) + 4,
          y: y(end.y) + 3.5,
          anchor: 'start',
        };
        if (viewport && !inside(end.y, [y0, y1])) {
          // Zoomed and the line leaves through the top/bottom: label it where it exits, inside the plot.
          const lastIn = [...l.pts].reverse().find((p) => inside(p.y, [y0, y1]));
          labelPos = lastIn
            ? { x: x(lastIn.x) - 4, y: end.y > y1 ? M.top + 11 : height - M.bottom - 4, anchor: 'end' }
            : null;
        }
        return { ...l, d: path(l.pts), end, labelPos };
      }),
      child: points.length > 1 ? path.curve(childCurve)(points) : null,
      proj: proj ? path.curve(curveMonotoneX)(proj) : null,
      visiblePoints: points.filter(visible),
      plotW,
      plotH,
    };
  }, [width, height, fill, lines, points, proj, spec, viewport, x0, x1, y0, y1]);

  const selected = geo?.visiblePoints.find((p) => p.id === selectedId) ?? null;
  const onBackgroundPress = () => {
    setSelectedId(null);
    if (!onBackgroundDoubleTap) return;
    const now = Date.now();
    if (now - lastBgTap.current < DOUBLE_TAP_MS) {
      lastBgTap.current = 0;
      onBackgroundDoubleTap();
    } else {
      lastBgTap.current = now;
    }
  };
  const clip = viewport ? `url(#${clipId})` : undefined;
  const onLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    setSize({ w: Math.round(w), h: Math.round(h) });
  };
  const s = useMemo(() => styles(t), [t]);

  return (
    <Pressable
      style={fill ? s.rootFill : s.root}
      onLayout={onLayout}
      onPress={onBackgroundPress}
      accessibilityLabel={`${spec.yTitle} según ${spec.xTitle.toLowerCase()}, ${points.length} mediciones`}
    >
      {geo && (
        <Svg width={width} height={height}>
          {/* Background: tap to dismiss the info box */}
          <Rect x={0} y={0} width={width} height={height} fill={t.surface} />

          {/* Grid + y axis labels */}
          {geo.yTicks.map((v) => (
            <G key={`y${v}`}>
              <Line x1={M.left} x2={width - M.right} y1={geo.y(v)} y2={geo.y(v)} stroke={t.grid} strokeWidth={1} />
              <SvgText x={M.left - 6} y={geo.y(v) + 3.5} fontSize={10} fill={t.muted} textAnchor="end">
                {fmtNum(v)}
              </SvgText>
            </G>
          ))}
          <SvgText x={M.left} y={14} fontSize={11} fill={t.inkSecondary} textAnchor="start">
            {spec.yTitle}
          </SvgText>

          {/* x axis */}
          <Line
            x1={M.left}
            x2={width - M.right}
            y1={height - M.bottom}
            y2={height - M.bottom}
            stroke={t.axis}
            strokeWidth={1}
          />
          {geo.xTicks.map((v) => (
            <G key={`x${v}`}>
              <Line
                x1={geo.x(v)}
                x2={geo.x(v)}
                y1={height - M.bottom}
                y2={height - M.bottom + 4}
                stroke={t.axis}
                strokeWidth={1}
              />
              <SvgText x={geo.x(v)} y={height - M.bottom + 15} fontSize={10} fill={t.muted} textAnchor="middle">
                {spec.xTickLabel(v)}
              </SvgText>
            </G>
          ))}
          <SvgText x={(M.left + width - M.right) / 2} y={height - 4} fontSize={11} fill={t.inkSecondary} textAnchor="middle">
            {spec.xTitle}
          </SvgText>

          {viewport && (
            <Defs>
              <ClipPath id={clipId}>
                <Rect x={M.left} y={M.top} width={geo.plotW} height={geo.plotH} />
              </ClipPath>
            </Defs>
          )}

          {/* Reference band + lines, child line and projection (clipped to the plot when zoomable) */}
          <G clipPath={clip}>
            {geo.band && <Path d={geo.band} fill={t.band} fillOpacity={0.1} />}
            {geo.refs.map(
              (r) =>
                r.d && (
                  <Path
                    key={r.key}
                    d={r.d}
                    fill="none"
                    stroke={r.main ? t.refMain : t.refLine}
                    strokeWidth={r.main ? 1.5 : 1}
                  />
                ),
            )}
            {geo.proj && (
              <Path
                d={geo.proj}
                fill="none"
                stroke={t.series}
                strokeWidth={2}
                strokeDasharray="5 4"
                strokeLinecap="round"
                opacity={0.8}
              />
            )}
            {geo.child && (
              <Path d={geo.child} fill="none" stroke={t.series} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            )}
          </G>
          {/* Line labels at the (visible) right edge, or where a zoomed line exits the plot */}
          {geo.refs.map(
            (r) =>
              r.labelPos && (
                <SvgText
                  key={`l${r.key}`}
                  x={r.labelPos.x}
                  y={r.labelPos.y}
                  fontSize={10}
                  fontWeight={r.main ? 'bold' : 'normal'}
                  fill={r.main ? t.inkSecondary : t.muted}
                  textAnchor={r.labelPos.anchor}
                >
                  {r.label}
                </SvgText>
              ),
          )}

          {/* Child data points */}
          {geo.visiblePoints.map((p) => (
            <Circle
              key={`d${p.id}`}
              cx={geo.x(p.x)}
              cy={geo.y(p.y)}
              r={p.id === selectedId ? DOT_R + 2 : DOT_R}
              fill={t.series}
              stroke={t.surface}
              strokeWidth={2}
            />
          ))}
        </Svg>
      )}
      {/* Touch targets live outside the SVG: react-native-svg's onPress leaks responder props to the DOM on web. */}
      {geo &&
        geo.visiblePoints.map((p) => (
          <Pressable
            key={`h${p.id}`}
            accessibilityRole="button"
            accessibilityLabel={`Medición del ${p.date}`}
            onPress={() => setSelectedId((cur) => (cur === p.id ? null : p.id))}
            style={[s.hit, { left: geo.x(p.x) - HIT_R, top: geo.y(p.y) - HIT_R }]}
          />
        ))}
      {geo && selected && (
        <InfoBox
          t={t}
          indicator={indicator}
          mode={mode}
          point={selected}
          unit={spec.unit}
          px={geo.x(selected.x)}
          py={geo.y(selected.y)}
          width={width}
          height={height}
        />
      )}
    </Pressable>
  );
}

const BOX_W = 150;
const BOX_H = 64;

function InfoBox({
  t,
  indicator,
  mode,
  point,
  unit,
  px,
  py,
  width,
  height,
}: {
  t: ChartTokens;
  indicator: Indicator;
  mode: ChartMode;
  point: ChartPoint;
  unit: 'cm' | 'kg';
  px: number;
  py: number;
  width: number;
  height: number;
}) {
  const s = useMemo(() => styles(t), [t]);
  // Below-right of the point (growth lines rise to the right, so this stays off the
  // child's line); flipped/clamped to stay inside the chart.
  const right = px + 14 + BOX_W <= width - 4;
  const left = Math.max(4, Math.min(right ? px + 14 : px - 14 - BOX_W, width - BOX_W - 4));
  const top = Math.max(4, Math.min(py + 10, height - BOX_H - 4));
  const detail = indicator === 'wfl' ? formatValue(point.x, 'cm') : formatAge(point.x);
  return (
    <View pointerEvents="none" style={[s.box, { left, top }]}>
      <Text style={s.boxValue}>
        {formatValue(point.y, unit)} · {mode === 'z' ? `z ${formatZ(point.z)}` : formatPercentile(point.percentile)}
      </Text>
      <Text style={s.boxLabel}>{formatDate(point.date)}</Text>
      <Text style={s.boxLabel}>{indicator === 'wfl' ? `Talla ${detail}` : `Edad ${detail}`}</Text>
    </View>
  );
}

const styles = (t: ChartTokens) =>
  StyleSheet.create({
    root: { width: '100%', aspectRatio: ASPECT, backgroundColor: t.surface, borderRadius: 12, overflow: 'hidden' },
    rootFill: { flex: 1, alignSelf: 'stretch', backgroundColor: t.surface, overflow: 'hidden' },
    hit: { position: 'absolute', width: HIT_R * 2, height: HIT_R * 2, borderRadius: HIT_R },
    box: {
      position: 'absolute',
      width: BOX_W,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: t.tooltip,
      borderWidth: 1,
      borderColor: t.border,
    },
    boxValue: { color: t.ink, fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
    boxLabel: { color: t.inkSecondary, fontSize: 12 },
  });
