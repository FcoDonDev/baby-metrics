import AsyncStorage from '@react-native-async-storage/async-storage';
import { emptyState, loadState, newId, saveState, STORAGE_KEY } from '../storage';
import { addChildTo, addMeasurementTo, deleteChildFrom, deleteMeasurementFrom } from '../store';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

beforeEach(() => AsyncStorage.clear());

describe('storage', () => {
  it('returns empty state when nothing stored', async () => {
    expect(await loadState()).toEqual(emptyState());
  });
  it('round-trips', async () => {
    const s = {
      version: 1 as const,
      children: [{ id: 'c', name: 'Ana', sex: 'F' as const, birthDate: '2025-01-01' }],
      measurements: [{ id: 'm', childId: 'c', date: '2025-02-01', weightKg: 4.2 }],
    };
    await saveState(s);
    expect(await loadState()).toEqual(s);
  });
  it('falls back on corrupt JSON or wrong shape', async () => {
    await AsyncStorage.setItem(STORAGE_KEY, '{nope');
    expect(await loadState()).toEqual(emptyState());
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2 }));
    expect(await loadState()).toEqual(emptyState());
  });
  it('generates distinct ids', () => {
    expect(newId()).not.toBe(newId());
  });
});

describe('reducers', () => {
  it('deleteChild cascades measurements', () => {
    let s = emptyState();
    s = addChildTo(s, { id: 'a', name: 'A', sex: 'M', birthDate: '2025-01-01' });
    s = addChildTo(s, { id: 'b', name: 'B', sex: 'F', birthDate: '2025-01-01' });
    s = addMeasurementTo(s, { id: '1', childId: 'a', date: '2025-02-01', weightKg: 4 });
    s = addMeasurementTo(s, { id: '2', childId: 'b', date: '2025-02-01', weightKg: 4 });
    s = deleteChildFrom(s, 'a');
    expect(s.children.map((c) => c.id)).toEqual(['b']);
    expect(s.measurements.map((m) => m.id)).toEqual(['2']);
    expect(deleteMeasurementFrom(s, '2').measurements).toEqual([]);
  });
});
