import * as ScreenOrientation from 'expo-screen-orientation';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MODES, Segmented, TABS } from '@/components/charts/ChartsSection';
import { type ChartMode, GrowthChart } from '@/components/charts/GrowthChart';
import { type ChartTokens, useChartTokens } from '@/components/charts/tokens';
import { useChartZoom } from '@/components/charts/useChartZoom';
import { chartPoints } from '@/lib/scores';
import { useStore } from '@/lib/store';
import type { Indicator } from '@/lib/who';

const NATIVE = Platform.OS !== 'web';
const SHORT_TABS = TABS.map((x) => ({ value: x.value, label: x.short }));
const SHORT_MODES = MODES.map((x) => ({ value: x.value, label: x.short }));

/** Fullscreen growth chart. On native it may rotate; app.json keeps the rest of the app portrait. */
export default function ChartFullscreen() {
  const params = useLocalSearchParams<{ id: string; indicator?: string; mode?: string }>();
  const { children, measurementsFor } = useStore();
  const t = useChartTokens();
  const s = useMemo(() => styles(t), [t]);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [indicator, setIndicator] = useState<Indicator>(
    TABS.some((x) => x.value === params.indicator) ? (params.indicator as Indicator) : 'lfa',
  );
  const [mode, setMode] = useState<ChartMode>(params.mode === 'z' ? 'z' : 'percentile');
  // Zoom is kept in normalized fractions, so it survives rotation; switching chart resets it.
  const zoom = useChartZoom();
  const changeIndicator = (v: Indicator) => {
    setIndicator(v);
    zoom.reset();
  };
  const changeMode = (v: ChartMode) => {
    setMode(v);
    zoom.reset();
  };

  // Allow auto-rotation while open; back to portrait on leave.
  useEffect(() => {
    if (!NATIVE) return;
    ScreenOrientation.unlockAsync().catch(() => {});
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    };
  }, []);

  const child = children.find((x) => x.id === params.id);
  const measurements = child ? measurementsFor(child.id) : null;
  const points = useMemo(
    () => (child && measurements ? chartPoints(child, measurements, indicator) : []),
    [child, measurements, indicator],
  );
  const tab = TABS.find((x) => x.value === indicator)!;

  const rotate = () => {
    const lock =
      width > height ? ScreenOrientation.OrientationLock.PORTRAIT_UP : ScreenOrientation.OrientationLock.LANDSCAPE;
    ScreenOrientation.lockAsync(lock).catch(() => {});
  };
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View
      style={[
        s.root,
        { paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right },
      ]}
    >
      <StatusBar hidden />
      <View style={s.bar}>
        <IconButton s={s} label="✕" a11y="Cerrar" onPress={close} />
        <Segmented t={t} options={SHORT_TABS} value={indicator} onChange={changeIndicator} small />
        <Segmented t={t} options={SHORT_MODES} value={mode} onChange={changeMode} small />
        {NATIVE && <IconButton s={s} label="↻" a11y="Girar pantalla" onPress={rotate} />}
        {zoom.zoomed && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Restablecer zoom"
            onPress={zoom.reset}
            hitSlop={6}
            style={({ pressed }) => [s.reset, pressed && { opacity: 0.6 }]}
          >
            <Text style={s.resetText}>Restablecer</Text>
          </Pressable>
        )}
      </View>
      {!child ? (
        <View style={s.empty}>
          <Text style={s.emptyText}>Niño/a no encontrado/a.</Text>
        </View>
      ) : points.length === 0 ? (
        <View style={s.empty}>
          <Text style={s.emptyText}>{tab.empty}</Text>
        </View>
      ) : (
        <View style={[s.chart, zoom.webStyle]} {...zoom.viewProps}>
          <GrowthChart
            indicator={indicator}
            sex={child.sex}
            points={points}
            mode={mode}
            fill
            viewport={zoom.viewport}
            onBackgroundDoubleTap={zoom.reset}
          />
        </View>
      )}
    </View>
  );
}

function IconButton({
  s,
  label,
  a11y,
  onPress,
}: {
  s: ReturnType<typeof styles>;
  label: string;
  a11y: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [s.icon, pressed && { opacity: 0.6 }]}
    >
      <Text style={s.iconText}>{label}</Text>
    </Pressable>
  );
}

const styles = (t: ChartTokens) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: t.surface },
    bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 6 },
    icon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: t.controlBg },
    iconText: { color: t.ink, fontSize: 16, fontWeight: '600' },
    reset: { height: 32, borderRadius: 16, paddingHorizontal: 12, justifyContent: 'center', backgroundColor: t.controlBg },
    resetText: { color: t.ink, fontSize: 13, fontWeight: '600' },
    chart: { flex: 1 },
    empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
    emptyText: { color: t.inkSecondary, fontSize: 14, textAlign: 'center' },
  });
