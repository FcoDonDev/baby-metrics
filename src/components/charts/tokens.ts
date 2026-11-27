import { useColorScheme } from 'react-native';

// Chart-local tokens (dataviz reference palette: chrome + series slot 1, validated light/dark).
const light = {
  surface: '#fcfcfb',
  ink: '#0b0b0b',
  inkSecondary: '#52514e',
  muted: '#898781',
  grid: '#e1e0d9',
  axis: '#c3c2b7',
  refLine: '#a9a79f',
  refMain: '#52514e',
  band: '#898781',
  series: '#2a78d6',
  tooltip: '#ffffff',
  border: 'rgba(11,11,11,0.10)',
  controlBg: '#efeee9',
  controlActive: '#ffffff',
};

export type ChartTokens = typeof light;

const dark: ChartTokens = {
  surface: '#1a1a19',
  ink: '#f0efec',
  inkSecondary: '#c3c2b7',
  muted: '#898781',
  grid: '#2c2c2a',
  axis: '#383835',
  refLine: '#5e5d58',
  refMain: '#c3c2b7',
  band: '#898781',
  series: '#3987e5',
  tooltip: '#262624',
  border: 'rgba(255,255,255,0.10)',
  controlBg: '#262624',
  controlActive: '#3a3a37',
};

export function useChartTokens(): ChartTokens {
  return useColorScheme() === 'dark' ? dark : light;
}
