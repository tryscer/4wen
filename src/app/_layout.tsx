import { Manrope_400Regular, Manrope_600SemiBold, Manrope_700Bold } from '@expo-google-fonts/manrope';
import { Unbounded_700Bold, Unbounded_800ExtraBold, useFonts } from '@expo-google-fonts/unbounded';
import { Stack } from 'expo-router';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { LibraryProvider } from '@/lib/LibraryProvider';
import { colors, fonts } from '@/lib/theme';

export default function RootLayout() {
  const [loaded, failed] = useFonts({
    Manrope_400Regular,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Unbounded_700Bold,
    Unbounded_800ExtraBold,
  });
  // If the font can't load, carry on with the system font rather than a blank screen.
  if (!loaded && !failed) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <LibraryProvider>
        <Stack
          screenOptions={{
            headerShadowVisible: false,
            headerTintColor: colors.ink,
            headerTitleStyle: { fontFamily: fonts.heavy, fontSize: 18 },
            contentStyle: { backgroundColor: colors.paper },
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false, title: '4wen' }} />
          <Stack.Screen name="tags" options={{ title: 'Your tags' }} />
          <Stack.Screen name="words" options={{ title: 'Your words' }} />
        </Stack>
      </LibraryProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
