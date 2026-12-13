import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { Stack, router, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, AppState, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { processQueue, recoverQueue } from '@/services/processor';
import { useHydrated, useStore } from '@/store';
import { C } from '@/theme';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  const hydrated = useHydrated();
  const onboarded = useStore((s) => s.onboarded);
  const segments = useSegments();

  // First run → onboarding.
  useEffect(() => {
    if (!hydrated) return;
    const inOnboarding = segments[0] === 'onboarding';
    // Read the store directly: the selector value can lag one render behind rehydration.
    if (!useStore.getState().onboarded && !inOnboarding) router.replace('/onboarding');
  }, [hydrated, onboarded, segments]);

  // Offline photo queue: recover on start, then retry when due and whenever the app comes back.
  useEffect(() => {
    if (!hydrated) return;
    recoverQueue();
    void processQueue();
    const timer = setInterval(() => void processQueue(), 30_000);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') void processQueue();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [hydrated]);

  if (!fontsLoaded || !hydrated) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={C.accent} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="snap" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="logged/[id]" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
        <Stack.Screen name="add-food" options={{ presentation: 'modal' }} />
      </Stack>
    </SafeAreaProvider>
  );
}
