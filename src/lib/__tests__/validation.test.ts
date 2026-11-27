import { validateChild, validateMeasurement } from '../validation';

const today = '2025-06-15';

describe('validateChild', () => {
  it('accepts valid', () => {
    expect(validateChild({ name: 'Ana', birthDate: '2025-01-01' }, today)).toEqual({});
  });
  it('rejects empty name, bad and future dates', () => {
    expect(validateChild({ name: '  ', birthDate: '2025-01-01' }, today).name).toBeDefined();
    expect(validateChild({ name: 'A', birthDate: '2025-02-30' }, today).birthDate).toBeDefined();
    expect(validateChild({ name: 'A', birthDate: '2025-06-16' }, today).birthDate).toBeDefined();
  });
});

describe('validateMeasurement', () => {
  const birth = '2025-01-01';
  it('accepts valid', () => {
    expect(validateMeasurement({ date: '2025-03-01', weightKg: 5 }, birth, today)).toEqual({});
    expect(validateMeasurement({ date: '2025-03-01', lengthCm: 60 }, birth, today)).toEqual({});
  });
  it('requires weight or length', () => {
    expect(validateMeasurement({ date: '2025-03-01' }, birth, today).form).toBeDefined();
  });
  it('checks date rules', () => {
    expect(validateMeasurement({ date: 'x', weightKg: 5 }, birth, today).date).toBeDefined();
    expect(validateMeasurement({ date: '2024-12-31', weightKg: 5 }, birth, today).date).toBeDefined();
    expect(validateMeasurement({ date: '2025-06-16', weightKg: 5 }, birth, today).date).toBeDefined();
    expect(validateMeasurement({ date: '2027-01-02', weightKg: 5 }, birth, '2030-01-01').date).toBeDefined();
    expect(validateMeasurement({ date: '2027-01-01', weightKg: 5 }, birth, '2030-01-01')).toEqual({});
  });
  it('checks ranges', () => {
    expect(validateMeasurement({ date: '2025-03-01', weightKg: 0.4 }, birth, today).weightKg).toBeDefined();
    expect(validateMeasurement({ date: '2025-03-01', weightKg: 31 }, birth, today).weightKg).toBeDefined();
    expect(validateMeasurement({ date: '2025-03-01', lengthCm: 39 }, birth, today).lengthCm).toBeDefined();
    expect(validateMeasurement({ date: '2025-03-01', lengthCm: 121 }, birth, today).lengthCm).toBeDefined();
  });
});
