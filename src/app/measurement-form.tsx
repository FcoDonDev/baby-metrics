import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { Button } from '../components/Button';
import { DateField } from '../components/DateField';
import { Field } from '../components/Field';
import { Screen } from '../components/Screen';
import { useColors } from '../components/theme';
import { useStore } from '../lib/store';
import { todayYMD, validateMeasurement, type Errors } from '../lib/validation';

const toText = (n?: number) => (n == null ? '' : String(n).replace('.', ','));

/** '' -> undefined; "3,5" or "3.5" -> 3.5; garbage -> NaN (fails range validation). */
function parseNum(s: string): number | undefined {
  const t = s.trim().replace(',', '.');
  if (t === '') return undefined;
  return /^\d*\.?\d+$|^\d+\.$/.test(t) ? Number(t) : NaN;
}

export default function MeasurementForm() {
  const { childId, id } = useLocalSearchParams<{ childId?: string; id?: string }>();
  const { children, measurements, addMeasurement, updateMeasurement } = useStore();
  const c = useColors();
  const child = children.find((x) => x.id === childId);
  const existing = id ? measurements.find((m) => m.id === id) : undefined;

  const [date, setDate] = useState(existing?.date ?? todayYMD());
  const [weight, setWeight] = useState(toText(existing?.weightKg));
  const [length, setLength] = useState(toText(existing?.lengthCm));
  const [errors, setErrors] = useState<Errors>({});

  if (!child) {
    return (
      <Screen>
        <Text style={{ color: c.text }}>Niño/a no encontrado/a.</Text>
      </Screen>
    );
  }

  const save = () => {
    const input = { date: date.trim(), weightKg: parseNum(weight), lengthCm: parseNum(length) };
    const errs = validateMeasurement(input, child.birthDate);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    if (existing) updateMeasurement({ ...existing, ...input });
    else addMeasurement({ childId: child.id, ...input });
    router.back();
  };

  return (
    <Screen>
      <DateField
        label="Fecha"
        value={date}
        onChange={setDate}
        error={errors.date}
        minimumDate={child.birthDate}
        maximumDate={todayYMD()}
        testID="date-input"
      />
      <Field
        label="Peso (kg)"
        value={weight}
        onChangeText={setWeight}
        error={errors.weightKg}
        placeholder="3,5"
        keyboardType="decimal-pad"
        testID="weight-input"
      />
      <Field
        label="Longitud (cm)"
        value={length}
        onChangeText={setLength}
        error={errors.lengthCm}
        placeholder="50"
        keyboardType="decimal-pad"
        testID="length-input"
      />
      {errors.form ? <Text style={{ color: c.danger, marginBottom: 12 }}>{errors.form}</Text> : null}
      <Button title="Guardar" onPress={save} testID="save-measurement" />
    </Screen>
  );
}
