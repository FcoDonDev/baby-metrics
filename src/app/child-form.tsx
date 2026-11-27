import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { DateField } from '../components/DateField';
import { Field } from '../components/Field';
import { Screen } from '../components/Screen';
import { useColors } from '../components/theme';
import { useStore } from '../lib/store';
import type { Sex } from '../lib/types';
import { todayYMD, validateChild, type Errors } from '../lib/validation';

export default function ChildForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { children, addChild, updateChild } = useStore();
  const existing = id ? children.find((x) => x.id === id) : undefined;
  const c = useColors();

  const [name, setName] = useState(existing?.name ?? '');
  const [sex, setSex] = useState<Sex>(existing?.sex ?? 'M');
  const [birthDate, setBirthDate] = useState(existing?.birthDate ?? '');
  const [errors, setErrors] = useState<Errors>({});

  const save = () => {
    const input = { name: name.trim(), birthDate: birthDate.trim() };
    const errs = validateChild(input);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    if (existing) {
      updateChild({ ...existing, name: input.name, sex, birthDate: input.birthDate });
      router.back();
    } else {
      const child = addChild({ name: input.name, sex, birthDate: input.birthDate });
      router.replace({ pathname: '/child/[id]', params: { id: child.id } });
    }
  };

  return (
    <Screen>
      <Field label="Nombre" value={name} onChangeText={setName} error={errors.name} placeholder="Nombre" testID="name-input" />
      <Text style={[styles.label, { color: c.text }]}>Sexo</Text>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Button title="Niño" variant={sex === 'M' ? 'primary' : 'secondary'} onPress={() => setSex('M')} />
        </View>
        <View style={styles.flex}>
          <Button title="Niña" variant={sex === 'F' ? 'primary' : 'secondary'} onPress={() => setSex('F')} />
        </View>
      </View>
      <DateField
        label="Fecha de nacimiento"
        value={birthDate}
        onChange={setBirthDate}
        error={errors.birthDate}
        maximumDate={todayYMD()}
        testID="birthdate-input"
      />
      <Button title="Guardar" onPress={save} testID="save-child" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '600', marginBottom: 6 },
  row: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  flex: { flex: 1 },
});
