import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/constants/theme';
import { boxCounts, nextReviewIn, packWords } from '@/lib/leitner';
import { inDays, num, plural, wordsN } from '@/lib/text';
import { useApp } from '@/store/app-store';

import { SideBox } from './side-box';
import { Button, Txt } from './ui';
import { WordRow } from './word-row';

export type Tally = {
  ok: number;
  bad: number;
  fresh: number;
  learned: number;
  /** Słowa, które wróciły dziś do przegródki 1. */
  back: string[];
  /** Pakiet otwarty w trakcie tej nauki. */
  opened: number | null;
};

export function Summary({ tally }: { tally: Tally }) {
  const { state, today, words } = useApp();
  const t = useTheme();
  const { ok, bad, fresh, learned, back, opened } = tally;
  const next = nextReviewIn(state.cards, today);
  const list = words.filter((w) => back.includes(w.en));
  const lines = [
    ok > 0 && `${wordsN(ok)} ${plural(ok, 'poszło', 'poszły', 'poszło')} o przegródkę dalej.`,
    learned > 0 && `${wordsN(learned)} ${plural(learned, 'wyszło', 'wyszły', 'wyszło')} z pudełka jako nauczone.`,
    fresh > 0 && `${wordsN(fresh)} ${plural(fresh, 'poznane', 'poznane', 'poznanych')} dziś pierwszy raz.`,
    bad > 0 && `${wordsN(bad)} ${plural(bad, 'wróciło', 'wróciły', 'wróciło')} do przegródki 1.`,
  ].filter((x) => x !== false);

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Txt kind="title" role="heading">
          {opened ? `Pakiet ${opened} otwarty` : 'Na dziś wszystko'}
        </Txt>
        <SideBox width={340} counts={boxCounts(state.cards, today).all} />
        <View style={styles.lines}>
          {opened !== null && <Txt kind="strong">Pakiet {opened - 1} zaliczony. W nowym {plural(packWords(words, opened).length, 'czeka', 'czekają', 'czeka')} {wordsN(packWords(words, opened).length)}.</Txt>}
          {lines.map((l) => (
            <Txt key={l}>{l}</Txt>
          ))}
          {next !== null && <Txt soft>Następna powtórka {inDays(next)}.</Txt>}
        </View>
        <Button label="Wróć do pudełka" onPress={() => router.replace('/')} style={styles.button} />
        {list.length > 0 && (
          <View>
            <Txt kind="heading" role="heading" style={styles.heading}>
              {plural(list.length, 'To słowo sprawdzę jutro', `Te ${num(list.length)} słowa sprawdzę jutro`, `Te ${num(list.length)} słów sprawdzę jutro`)}
            </Txt>
            <View style={[styles.list, { backgroundColor: t.sheet }]}>
              {list.map((w) => (
                <WordRow key={w.en} word={w} />
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', padding: 24, gap: 20, flexGrow: 1, justifyContent: 'center' },
  lines: { gap: 6 },
  button: { alignSelf: 'flex-start', minWidth: 220 },
  heading: { marginTop: 14, marginBottom: 10 },
  list: { borderRadius: 14, paddingHorizontal: 14 },
});
