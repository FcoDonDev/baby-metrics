import { scaleLinear } from 'd3-scale';
import { area, curveLinear, curveMonotoneX, line } from 'd3-shape';
import { useMemo, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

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

export type ChartMode = 'percentile' | 'z';
export type GrowthChartProps = {
  indicator: Indicator;
  sex: Sex;
  /** From chartPoints(); sorted by date. */
  points: ChartPoint[];
  mode: ChartMode;
  /** Fill the parent (width and height from layout) instead of a full-width 4:3 box. */
  fill?: boolean;
};

const ASPECT = 4 / 3;
const M = { top: 28, right: 34, bottom: 34, left: 38 };
const HIT_R = 16;
const DOT_R = 4;

type Spec = {
  xDomain: [number, number];
  refStep: number;
  xTicks: number[];
  xTickLabel: (x: number) => string;
  xTitle: string;
  yTitle: string;
  unit: 'cm' | 'kg';
};

const MONTH_TICKS = Array.from({ length: 13 }, (_, i) => i * 2 * DAYS_PER_MONTH);

const SPECS: Record<Indicator, Spec> = {
  lfa: {
    xDomain: [0, 730],
    refStep: 5,
    xTicks: MONTH_TICKS,
    xTickLabel: (d) => String(Math.round(d / DAYS_PER_MONTH)),
    xTitle: 'Edad (meses)',
    yTitle: 'Talla (cm)',
    unit: 'cm',
  },
  wfa: {
    xDomain: [0, 730],
    refStep: 5,
    xTicks: MONTH_TICKS,
    xTickLabel: (d) => String(Math.round(d / DAYS_PER_MONTH)),
    xTitle: 'Edad (meses)',
    yTitle: 'Peso (kg)',
    unit: 'kg',
  },
  wfl: {
    xDomain: [45, 110],
    refStep: 0.5,
    xTicks: Array.from({ length: 14 }, (_, i) => 45 + i * 5),
    xTickLabel: (cm) => String(cm),
    xTitle: 'Talla (cm)',
    yTitle: 'Peso (kg)',
    unit: 'kg',
  },
};

type RefLine = { key: string; label: string; main: boolean; pts: Point[] };

function refLines(ind: Indicator, sex: Sex, mode: ChartMode): RefLine[] {
  const [from, to] = SPECS[ind].xDomain;
  const step = SPECS[ind].refStep;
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

export function GrowthChart({ indicator, sex, points, mode, fill = false }: GrowthChartProps) {
  const t = useChartTokens();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const spec = SPECS[indicator];
  const width = size.w;
  const height = fill ? size.h : width / ASPECT;

  const lines = useMemo(() => refLines(indicator, sex, mode), [indicator, sex, mode]);
  const proj = useMemo(() => projection(indicator, sex, points), [indicator, sex, points]);

  const geo = useMemo(() => {
    const plotW = width - M.left - M.right;
    const plotH = height - M.top - M.bottom;
    if (plotW <= 0 || plotH <= 0) return null;
    const lo = lines[0].pts;
    const hi = lines[lines.length - 1].pts;
    const ys = [
      ...lo.map((p) => p.y),
      ...hi.map((p) => p.y),
      ...points.map((p) => p.y),
      ...(proj ?? []).map((p) => p.y),
    ];
    const x = scaleLinear().domain(spec.xDomain).range([M.left, width - M.right]);
    const y = scaleLinear()
      .domain([Math.min(...ys), Math.max(...ys)])
      .nice()
      .range([height - M.bottom, M.top]);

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
      xTicks: thinTicks(spec.xTicks, plotW, 16),
      band,
      refs: lines.map((l) => ({ ...l, d: path(l.pts), end: l.pts[l.pts.length - 1] })),
      child: points.length > 1 ? path.curve(childCurve)(points) : null,
      proj: proj ? path.curve(curveMonotoneX)(proj) : null,
    };
  }, [width, height, fill, lines, points, proj, spec]);

  const selected = points.find((p) => p.id === selectedId) ?? null;
  const onLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    setSize({ w: Math.round(w), h: Math.round(h) });
  };
  const s = useMemo(() => styles(t), [t]);

  return (
    <Pressable
      style={fill ? s.rootFill : s.root}
      onLayout={onLayout}
      onPress={() => setSelectedId(null)}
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
                {v}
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

          {/* Reference band + lines */}
          {geo.band && <Path d={geo.band} fill={t.band} fillOpacity={0.1} />}
          {geo.refs.map((r) => (
            <G key={r.key}>
              {r.d && (
                <Path
                  d={r.d}
                  fill="none"
                  stroke={r.main ? t.refMain : t.refLine}
                  strokeWidth={r.main ? 1.5 : 1}
                />
              )}
              <SvgText
                x={geo.x(r.end.x) + 4}
                y={geo.y(r.end.y) + 3.5}
                fontSize={10}
                fontWeight={r.main ? 'bold' : 'normal'}
                fill={r.main ? t.inkSecondary : t.muted}
                textAnchor="start"
              >
                {r.label}
              </SvgText>
            </G>
          ))}

          {/* Child data */}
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
          {points.map((p) => (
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
        points.map((p) => (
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
