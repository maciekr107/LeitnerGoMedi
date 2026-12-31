import {
  Gabarito_400Regular, Gabarito_500Medium, Gabarito_600SemiBold, Gabarito_700Bold, useFonts,
} from '@expo-google-fonts/gabarito';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

import '@/global.css';
import { NoticeProvider } from '@/components/notice';
import { Txt } from '@/components/ui';
import { useTheme } from '@/constants/theme';
import { AccountProvider } from '@/store/account';
import { AppProvider } from '@/store/app-store';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const t = useTheme();
  const [fonts, fontError] = useFonts({
    Gabarito_400Regular, Gabarito_500Medium, Gabarito_600SemiBold, Gabarito_700Bold,
  });
  const [dataReady, setDataReady] = useState(false);
  const onReady = useCallback(() => setDataReady(true), []);
  const ready = (fonts || fontError !== null) && dataReady;
  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  const base = t.scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navigation = {
    ...base,
    colors: { ...base.colors, primary: t.accent, background: t.table, card: t.table, text: t.ink, border: t.line },
  };
  return (
    <ThemeProvider value={navigation}>
      <View style={{ flex: 1, backgroundColor: t.table }}>
        <AppProvider onReady={onReady} failure={(message) => <Failure message={message} />}>
          <NoticeProvider>
            <AccountProvider>
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.table } }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="nauka" options={{ animation: 'fade', gestureEnabled: false }} />
                <Stack.Screen name="start" options={{ animation: 'fade', gestureEnabled: false }} />
                <Stack.Screen name="test/[id]" options={{ animation: 'fade', gestureEnabled: false }} />
                <Stack.Screen name="slowo/[en]" options={sheet} />
              </Stack>
            </AccountProvider>
          </NoticeProvider>
        </AppProvider>
        <StatusBar style="auto" />
      </View>
    </ThemeProvider>
  );
}

/** Arkusz od dołu w telefonie, zwykły ekran w przeglądarce. */
const sheet =
  Platform.OS === 'web'
    ? ({ presentation: 'transparentModal', animation: 'none', contentStyle: { backgroundColor: 'transparent' } } as const)
    : ({ presentation: 'formSheet', sheetGrabberVisible: true, sheetAllowedDetents: 'fitToContents' } as const);

function Failure({ message }: { message: string }) {
  return (
    <View role="alert" style={{ flex: 1, justifyContent: 'center', alignSelf: 'center', maxWidth: 480, padding: 24, gap: 12 }}>
      <Txt kind="title">Nie udało się otworzyć bazy z postępem</Txt>
      <Txt>
        {Platform.OS === 'web'
          ? 'Jeśli LeitnerGoMedi jest otwarte w innej karcie, zamknij ją i odśwież tę stronę.'
          : 'Zamknij aplikację całkowicie i otwórz ją jeszcze raz.'}
      </Txt>
      <Txt kind="small" soft>
        {message}
      </Txt>
    </View>
  );
}
