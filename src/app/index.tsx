import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import { useColors } from '../components/theme';
import { ageInDays, formatAge } from '../lib/age';
import { useStore } from '../lib/store';
import { todayYMD } from '../lib/validation';

export default function Index() {
  const { children } = useStore();
  const c = useColors();
  const today = todayYMD();
  return (
    <Screen>
      {children.length === 0 ? (
        <View style={styles.empty}>
          <Text style={[styles.emptyText, { color: c.muted }]}>
            Aún no hay niños o niñas registrados. Agrega el primero para comenzar.
          </Text>
        </View>
      ) : (
        children.map((child) => (
          <Pressable
            key={child.id}
            testID={`child-${child.id}`}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/child/[id]', params: { id: child.id } })}
            style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}
          >
            <Text style={[styles.name, { color: c.text }]}>{child.name}</Text>
            <Text style={{ color: c.muted }}>
              {child.sex === 'M' ? 'Niño' : 'Niña'} · {formatAge(Math.max(0, ageInDays(child.birthDate, today)))}
            </Text>
          </Pressable>
        ))
      )}
      <Button title="Agregar niño/a" onPress={() => router.push('/child-form')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  empty: { paddingVertical: 32, alignItems: 'center' },
  emptyText: { fontSize: 16, textAlign: 'center' },
  card: { borderWidth: 1, borderRadius: 12, padding: 16, marginBottom: 12 },
  name: { fontSize: 18, fontWeight: '600', marginBottom: 2 },
});
