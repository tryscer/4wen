import { Stack } from 'expo-router';

import { LibraryProvider } from '@/lib/LibraryProvider';
import { colors } from '@/lib/theme';

export default function RootLayout() {
  return (
    <LibraryProvider>
      <Stack screenOptions={{ headerShadowVisible: false, headerTintColor: colors.ink, contentStyle: { backgroundColor: colors.paper } }}>
        <Stack.Screen name="index" options={{ headerShown: false, title: '4wen' }} />
        <Stack.Screen name="add" options={{ title: 'Add songs' }} />
        <Stack.Screen name="tags" options={{ title: 'Your tags' }} />
      </Stack>
    </LibraryProvider>
  );
}
