import { Pressable, StyleSheet, Text } from 'react-native';
import { useColors } from './theme';

interface Props {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  small?: boolean;
  testID?: string;
}

export function Button({ title, onPress, variant = 'primary', small, testID }: Props) {
  const c = useColors();
  const bg = variant === 'primary' ? c.primary : 'transparent';
  const fg = variant === 'primary' ? c.onPrimary : variant === 'danger' ? c.danger : c.primary;
  const border = variant === 'primary' ? c.primary : variant === 'danger' ? c.danger : c.border;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        small && styles.small,
        { backgroundColor: bg, borderColor: border, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={[styles.text, small && styles.textSmall, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { borderWidth: 1, borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center' },
  small: { paddingVertical: 6, paddingHorizontal: 10 },
  text: { fontSize: 16, fontWeight: '600' },
  textSmall: { fontSize: 14 },
});
