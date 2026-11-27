import { useColorScheme } from 'react-native';

const light = {
  bg: '#f6f7f9',
  card: '#ffffff',
  text: '#1c1e21',
  muted: '#6b7280',
  border: '#d9dde3',
  primary: '#2563eb',
  onPrimary: '#ffffff',
  danger: '#dc2626',
};

const dark: typeof light = {
  bg: '#0f1115',
  card: '#1b1e24',
  text: '#f2f3f5',
  muted: '#9aa1ad',
  border: '#343944',
  primary: '#3b82f6',
  onPrimary: '#ffffff',
  danger: '#f87171',
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

export const MAX_WIDTH = 640;
