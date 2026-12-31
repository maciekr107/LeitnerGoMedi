import { router } from 'expo-router';
import type { PropsWithChildren, ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme, WIDE } from '@/constants/theme';

import { IconButton, Txt } from './ui';

export const PAGE_WIDTH = 860;

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** Nagłówek ekranu wchodzącego w głąb: strzałka wstecz i tytuł. */
export function PageHeader({ title, badge, children }: PropsWithChildren<{ title: string; badge?: ReactNode }>) {
  return (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <IconButton icon="back" label="Wróć" onPress={goBack} />
        {badge}
        <Txt kind="title" role="heading" style={styles.title}>
          {title}
        </Txt>
      </View>
      {children}
    </View>
  );
}

/** Przewijany ekran jednej z kart. */
export function TabPage({ title, children }: PropsWithChildren<{ title: string }>) {
  const wide = useWindowDimensions().width >= WIDE;
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <ScrollView contentContainerStyle={[styles.content, wide && styles.contentWide]}>
          <Txt kind="title" role="heading">
            {title}
          </Txt>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Zawartość arkusza; w przeglądarce sam rysuje tło i ramkę. */
export function Sheet({ title, children }: PropsWithChildren<{ title: string }>) {
  const t = useTheme();
  const head = (
    <View style={styles.sheetHead}>
      <Txt kind="heading" role="heading" style={styles.title}>
        {title}
      </Txt>
      <IconButton icon="close" label="Zamknij" onPress={goBack} />
    </View>
  );
  if (Platform.OS !== 'web') {
    return (
      <View style={[styles.sheet, { backgroundColor: t.table }]}>
        {head}
        {children}
      </View>
    );
  }
  return (
    <View style={styles.backdrop} onStartShouldSetResponder={() => true} onResponderRelease={(e) => e.target === e.currentTarget && goBack()}>
      <ScrollView role="dialog" aria-label={title} style={[styles.dialog, { backgroundColor: t.table, boxShadow: `0 24px 60px ${t.shadow}` }]} contentContainerStyle={styles.sheet}>
        {head}
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { gap: 10, paddingTop: 8, paddingBottom: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: -10 },
  title: { flex: 1 },
  content: { width: '100%', maxWidth: PAGE_WIDTH, alignSelf: 'center', paddingHorizontal: 22, paddingTop: 14, paddingBottom: 40, gap: 14 },
  contentWide: { paddingTop: 28 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', marginRight: -8 },
  sheet: { padding: 22, paddingBottom: 34, gap: 16 },
  backdrop: { flex: 1, backgroundColor: 'rgba(8, 28, 44, 0.45)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  dialog: { width: '100%', maxWidth: 480, maxHeight: '100%', flexGrow: 0, borderRadius: 14 },
});
