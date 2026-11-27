import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { MAX_WIDTH, useColors } from './theme';

/** Scrollable, themed screen with content centered up to MAX_WIDTH. */
export function Screen({ children }: { children: ReactNode }) {
  const c = useColors();
  return (
    <ScrollView
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.inner}>{children}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, alignItems: 'center', padding: 16 },
  inner: { width: '100%', maxWidth: MAX_WIDTH },
});
