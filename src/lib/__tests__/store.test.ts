import { emptyState } from '../storage';
import { addMeasurementsTo } from '../store';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

describe('addMeasurementsTo', () => {
  it('adds many measurements in one transition', () => {
    const s = addMeasurementsTo(emptyState(), [
      { id: 'a', childId: 'c', date: '2025-01-01', weightKg: 3 },
      { id: 'b', childId: 'c', date: '2025-01-02', lengthCm: 50 },
    ]);
    expect(s.measurements.map((m) => m.id)).toEqual(['a', 'b']);
  });
});
