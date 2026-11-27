import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { chartPoints } from '@/lib/scores';
import { projection } from '@/lib/trend';
import type { Child, Measurement } from '@/lib/types';
import type { Indicator } from '@/lib/who';

import { type ChartMode, GrowthChart } from './GrowthChart';
import { type ChartTokens, useChartTokens } from './tokens';

export type ChartsSectionProps = {
  child: Child;
  measurements: Measurement[];
};

export const TABS: { value: Indicator; label: string; short: string; empty: string }[] = [
  { value: 'lfa', label: 'Talla/edad', short: 'T/E', empty: 'Aún no hay mediciones de talla para este gráfico.' },
  { value: 'wfa', label: 'Peso/edad', short: 'P/E', empty: 'Aún no hay mediciones de peso para este gráfico.' },
  {
    value: 'wfl',
    label: 'Peso/talla',
    short: 'P/T',
    empty: 'Este gráfico necesita mediciones con peso y talla (45–110 cm).',
  },
];

export const MODES: { value: ChartMode; label: string; short: string }[] = [
  { value: 'percentile', label: 'Percentiles', short: 'Percentiles' },
  { value: 'z', label: 'Puntaje Z', short: 'Z' },
];

export function Segmented<T extends string>({
  t,
  options,
  value,
  onChange,
  small,
}: {
  t: ChartTokens;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  small?: boolean;
}) {
  const s = useMemo(() => styles(t), [t]);
  return (
    <View style={[s.seg, small && s.segSmall]} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[s.segItem, small ? s.segItemSmall : s.segItemFill, active && s.segActive]}
          >
            <Text style={[s.segText, small && s.segTextSmall, active && s.segTextActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ChartsSection({ child, measurements }: ChartsSectionProps) {
  const t = useChartTokens();
  const s = useMemo(() => styles(t), [t]);
  const [indicator, setIndicator] = useState<Indicator>('lfa');
  const [mode, setMode] = useState<ChartMode>('percentile');

  const points = useMemo(
    () => chartPoints(child, measurements, indicator),
    [child, measurements, indicator],
  );
  const hasProjection = useMemo(
    () => projection(indicator, child.sex, points) != null,
    [indicator, child.sex, points],
  );
  const tab = TABS.find((x) => x.value === indicator)!;

  return (
    <View style={s.section}>
      <Segmented t={t} options={TABS} value={indicator} onChange={setIndicator} />
      <View style={s.modeRow}>
        {points.length > 0 && (
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({ pathname: '/chart/[id]', params: { id: child.id, indicator, mode } })
            }
            style={({ pressed }) => [s.fullBtn, pressed && s.fullBtnPressed]}
          >
            <Text style={s.fullBtnText}>Pantalla completa</Text>
          </Pressable>
        )}
        <Segmented t={t} options={MODES} value={mode} onChange={setMode} small />
      </View>
      {points.length === 0 ? (
        <View style={s.empty}>
          <Text style={s.emptyText}>{tab.empty}</Text>
        </View>
      ) : (
        <GrowthChart indicator={indicator} sex={child.sex} points={points} mode={mode} />
      )}
      <Text style={s.caption}>
        Referencia: OMS 2006 · {child.sex === 'M' ? 'Niño' : 'Niña'}
        {hasProjection && points.length > 0 ? ' · Punteada: proyección 60 días' : ''}
      </Text>
    </View>
  );
}

const styles = (t: ChartTokens) =>
  StyleSheet.create({
    section: { gap: 10 },
    seg: { flexDirection: 'row', backgroundColor: t.controlBg, borderRadius: 10, padding: 3 },
    segSmall: { alignSelf: 'flex-start', borderRadius: 8, padding: 2 },
    segItem: { alignItems: 'center', paddingVertical: 8, borderRadius: 8 },
    segItemFill: { flex: 1 },
    segItemSmall: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 6 },
    segActive: { backgroundColor: t.controlActive, borderWidth: StyleSheet.hairlineWidth, borderColor: t.border },
    segText: { color: t.inkSecondary, fontSize: 14, fontWeight: '500' },
    segTextSmall: { fontSize: 13 },
    segTextActive: { color: t.ink, fontWeight: '600' },
    modeRow: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8 },
    fullBtn: { marginRight: 'auto', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: t.controlBg },
    fullBtnPressed: { opacity: 0.6 },
    fullBtnText: { color: t.ink, fontSize: 13, fontWeight: '500' },
    empty: {
      width: '100%',
      aspectRatio: 4 / 3,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
      borderRadius: 12,
      backgroundColor: t.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.border,
    },
    emptyText: { color: t.inkSecondary, fontSize: 14, textAlign: 'center' },
    caption: { color: t.inkSecondary, fontSize: 12 },
  });
