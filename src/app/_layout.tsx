import { Stack } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useColors } from '../components/theme';
import { StoreProvider, useStore } from '../lib/store';

function Navigator() {
  const { ready } = useStore();
  const c = useColors();
  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }}>
        <ActivityIndicator size="large" color={c.primary} />
      </View>
    );
  }
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: c.card },
        headerTintColor: c.text,
        contentStyle: { backgroundColor: c.bg },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Baby Metrics' }} />
      <Stack.Screen name="child-form" options={{ title: 'Niño/a' }} />
      <Stack.Screen name="child/[id]" options={{ title: 'Detalle' }} />
      <Stack.Screen name="measurement-form" options={{ title: 'Medición' }} />
      <Stack.Screen name="chart/[id]" options={{ headerShown: false, animation: 'fade' }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <StoreProvider>
      <Navigator />
    </StoreProvider>
  );
}
