import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Screen } from '../../components/Screen';
import { ChartsSection } from '../../components/charts/ChartsSection';
import { confirm, notify } from '../../components/confirm';
import { useColors } from '../../components/theme';
import { ageInDays, formatAge } from '../../lib/age';
import { csvFilename, measurementsToCsv, parseMeasurementsCsv, planImport } from '../../lib/csv';
import { exportTextFile, pickTextFile } from '../../lib/fileio';
import { useStore } from '../../lib/store';
import { todayYMD } from '../../lib/validation';

export default function ChildDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { children, measurements, measurementsFor, addMeasurements, deleteChild, deleteMeasurement } = useStore();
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

  const onExport = async () => {
    try {
      await exportTextFile(csvFilename(child), measurementsToCsv(child, measurementsFor(child.id)));
    } catch (e) {
      notify('No se pudo exportar', e instanceof Error ? e.message : 'Error desconocido');
    }
  };
  const onImport = async () => {
    try {
      const text = await pickTextFile();
      if (text == null) return;
      const parsed = parseMeasurementsCsv(text);
      const plan = planImport(child, measurements, parsed);
      addMeasurements(child.id, plan.toAdd);
      const errors = [...parsed.errors, ...plan.invalid].sort((a, b) => a.line - b.line);
      const lines = [
        `Agregadas: ${plan.toAdd.length} · Omitidas (fecha repetida): ${plan.skippedDuplicates} · Con errores: ${errors.length}`,
        ...errors.slice(0, 5).map((e) => `Línea ${e.line}: ${e.message}`),
      ];
      if (errors.length > 5) lines.push(`… y ${errors.length - 5} más`);
      notify('Importación de CSV', lines.join('\n'));
    } catch (e) {
      notify('No se pudo importar', e instanceof Error ? e.message : 'Error desconocido');
    }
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
      <View style={[styles.row, { marginBottom: 12 }]}>
        {list.length > 0 ? <Button small variant="secondary" title="Exportar CSV" onPress={onExport} /> : null}
        <Button small variant="secondary" title="Importar CSV" onPress={onImport} />
      </View>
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
