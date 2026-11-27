import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useColors } from './theme';

interface Props extends TextInputProps {
  label: string;
  error?: string;
}

export function Field({ label, error, style, ...input }: Props) {
  const c = useColors();
  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: c.text }]}>{label}</Text>
      <TextInput
        placeholderTextColor={c.muted}
        {...input}
        style={[
          styles.input,
          { color: c.text, backgroundColor: c.card, borderColor: error ? c.danger : c.border },
          style,
        ]}
      />
      {error ? <Text style={[styles.error, { color: c.danger }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 12, fontSize: 16 },
  error: { fontSize: 13, marginTop: 4 },
});
