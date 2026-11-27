import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppState } from './types';

export const STORAGE_KEY = 'baby-metrics:v1';

export const emptyState = (): AppState => ({ version: 1, children: [], measurements: [] });

export function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export async function loadState(): Promise<AppState> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const p = JSON.parse(raw);
    if (p && p.version === 1 && Array.isArray(p.children) && Array.isArray(p.measurements)) {
      return { version: 1, children: p.children, measurements: p.measurements };
    }
  } catch {
    // fall through to empty state
  }
  return emptyState();
}

export async function saveState(state: AppState): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
