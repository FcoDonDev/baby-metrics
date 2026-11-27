import { StyleSheet, Text, View } from 'react-native';
import type { DateFieldProps } from './DateField';
import { useColors } from './theme';

export function DateField({ label, value, onChange, error, minimumDate, maximumDate, testID }: DateFieldProps) {
  const c = useColors();
  const id = `datefield-${testID ?? label}`;
  return (
    <View style={styles.wrap}>
      <label htmlFor={id} style={{ color: c.text, fontSize: 14, fontWeight: 600, marginBottom: 6 }}>
        {label}
      </label>
      <input
        id={id}
        data-testid={testID}
        type="date"
        lang="es-CL"
        value={value}
        min={minimumDate}
        max={maximumDate}
        onChange={(e) => onChange(e.target.value)}
        style={{
          color: c.text,
          backgroundColor: c.card,
          border: `1px solid ${error ? c.danger : c.border}`,
          borderRadius: 10,
          padding: '10px 12px',
          fontSize: 16,
          fontFamily: 'inherit',
          colorScheme: c.card === '#ffffff' ? 'light' : 'dark',
          boxSizing: 'border-box',
          width: '100%',
        }}
      />
      {error ? <Text style={[styles.error, { color: c.danger }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 16 },
  error: { fontSize: 13, marginTop: 4 },
});
