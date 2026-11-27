import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Screen } from '../../components/Screen';
import { ChartsSection } from '../../components/charts/ChartsSection';
import { confirm } from '../../components/confirm';
import { useColors } from '../../components/theme';
import { ageInDays, formatAge } from '../../lib/age';
import { useStore } from '../../lib/store';
import { todayYMD } from '../../lib/validation';

export default function ChildDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { children, measurementsFor, deleteChild, deleteMeasurement } = useStore();
  const c = useColors();
  const child = children.find((x) => x.id === id);

  if (!child) {
    return (
      <Screen>
        <Text style={{ color: c.text }}>Niño/a no encontrado/a.</Text>
      </Screen>
    );
  }

  const list = [...measurementsFor(child.id)].reverse();

  const onDeleteChild = async () => {
    if (await confirm('Eliminar niño/a', `¿Eliminar a ${child.name} y todas sus mediciones?`)) {
      deleteChild(child.id);
      router.replace('/');
    }
  };
  const onDeleteMeasurement = async (mid: string) => {
    if (await confirm('Eliminar medición', '¿Eliminar esta medición?')) deleteMeasurement(mid);
  };

  return (
    <Screen>
      <Text style={[styles.title, { color: c.text }]}>{child.name}</Text>
      <Text style={{ color: c.muted, marginBottom: 12 }}>
        {child.sex === 'M' ? 'Niño' : 'Niña'} · {formatAge(Math.max(0, ageInDays(child.birthDate, todayYMD())))}
      </Text>
      <View style={styles.row}>
        <Button
          small
          variant="secondary"
          title="Editar"
          onPress={() => router.push({ pathname: '/child-form', params: { id: child.id } })}
        />
        <Button small variant="danger" title="Eliminar" onPress={onDeleteChild} />
      </View>

      <View style={[styles.charts, { borderColor: c.border, backgroundColor: c.card }]}>
        <ChartsSection child={child} measurements={measurementsFor(child.id)} />
      </View>

      <Button
        title="Agregar medición"
        onPress={() => router.push({ pathname: '/measurement-form', params: { childId: child.id } })}
      />

      <Text style={[styles.section, { color: c.text }]}>Mediciones</Text>
      {list.length === 0 ? <Text style={{ color: c.muted }}>Sin mediciones todavía.</Text> : null}
      {list.map((m) => (
        <View key={m.id} style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={{ color: c.text, fontWeight: '600' }}>
            {m.date} · {formatAge(Math.max(0, ageInDays(child.birthDate, m.date)))}
          </Text>
          <Text style={{ color: c.text }}>
            Peso: {m.weightKg != null ? `${String(m.weightKg).replace('.', ',')} kg` : '—'} · Longitud:{' '}
            {m.lengthCm != null ? `${String(m.lengthCm).replace('.', ',')} cm` : '—'}
          </Text>
          <View style={[styles.row, { marginTop: 8, marginBottom: 0 }]}>
            <Button
              small
              variant="secondary"
              title="Editar"
              onPress={() => router.push({ pathname: '/measurement-form', params: { childId: child.id, id: m.id } })}
            />
            <Button small variant="danger" title="Eliminar" onPress={() => onDeleteMeasurement(m.id)} />
          </View>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 24, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  charts: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 16 },
  section: { fontSize: 18, fontWeight: '600', marginTop: 24, marginBottom: 8 },
  card: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 10 },
});
