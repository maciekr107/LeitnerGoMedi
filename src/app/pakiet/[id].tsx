import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PAGE_WIDTH, PageHeader } from '@/components/page';
import { StackBar } from '@/components/stack-bar';
import { Button, Icon, Txt } from '@/components/ui';
import { WordRow } from '@/components/word-row';
import { FONT, RADIUS, useTheme } from '@/constants/theme';
import { isExpert, missingToPass, packCount, packStats, packWords } from '@/lib/leitner';
import { wordsN } from '@/lib/text';
import { PACKS } from '@/lib/words';
import { useApp } from '@/store/app-store';
import { useTrialLock } from '@/store/trial-lock';

const LIMIT = 100;

export default function PackScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { state, words, resumePack, switchExpert } = useApp();
  const lock = useTrialLock();
  const t = useTheme();
  const [query, setQuery] = useState('');
  const info = PACKS.get(id);
  if (!info) return <Redirect href="/pakiety" />;

  const q = query.trim().toLowerCase();
  // Szukanie obejmuje całą bazę, przeglądanie tylko ten pakiet.
  const list = q
    ? words.filter((w) => w.en.toLowerCase().startsWith(q) || w.pl.some((p) => p.toLowerCase().startsWith(q))).slice(0, LIMIT)
    : packWords(words, id);
  const stats = packStats(words, state.cards, id);
  const missing = missingToPass(stats, state.settings.passPercent);
  const skipped = state.skipped.includes(id);
  const expert = isExpert(id);
  const learning = state.expert.includes(id);
  // Z bieżącego pakietu przeskakuje się do następnego, a z zamkniętego od razu do niego.
  const target = expert ? null : id === state.unlocked && id < packCount(words) && missing > 0 ? id + 1 : id > state.unlocked ? id : null;
  const status = expert
    ? missing === 0
      ? 'Zaliczony.'
      : learning
        ? 'W nauce: przychodzą z niego nowe słowa.'
        : 'Poza nauką. Włącz go, a dostaniesz z niego nowe słowa.'
    : id > state.unlocked
      ? `Zamknięty. Otworzy się po zaliczeniu pakietu ${id - 1}.`
      : missing === 0
        ? 'Zaliczony.'
        : skipped
          ? 'Pominięty: nie przychodzą z niego nowe słowa.'
          : `Do zaliczenia: jeszcze ${wordsN(missing)} w przegródce 5.`;

  return (
    <SafeAreaView style={styles.screen}>
      <FlatList
        data={list}
        keyExtractor={(w) => w.en}
        renderItem={({ item }) => <WordRow word={item} />}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={16}
        ListHeaderComponent={
          <PageHeader title={expert ? info.title : `Pakiet ${id}: ${info.title}`}>
            <Txt soft>
              {info.lead} {wordsN(stats.size)}. {status}
            </Txt>
            {(expert ? stats.boxes[0] < stats.size : id <= state.unlocked) && <StackBar boxes={stats.boxes} />}
            {expert && (
              <Button
                kind={learning ? 'plain' : undefined}
                label={learning ? 'Wstrzymaj ten pakiet' : 'Ucz się tego pakietu'}
                onPress={() => switchExpert(id)}
                style={styles.action}
              />
            )}
            {skipped && missing > 0 && <Button kind="plain" label="Ucz się tego pakietu" onPress={() => resumePack(id)} style={styles.action} />}
            {target !== null && (
              <View style={styles.jump}>
                <Button
                  kind="plain"
                  icon="skip"
                  label={target === id ? 'Przeskocz do tego pakietu' : 'Przeskocz ten pakiet'}
                  disabled={lock !== null}
                  onPress={() => router.push(`/test/${target}`)}
                />
                {lock && (
                  <Txt kind="small" soft>
                    Następna próba o {lock}
                  </Txt>
                )}
              </View>
            )}
            <View style={[styles.search, { backgroundColor: t.sheet }]}>
              <Icon name="search" color={t.soft} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Szukaj po angielsku lub polsku"
                placeholderTextColor={t.soft}
                autoCapitalize="none"
                autoCorrect={false}
                aria-label="Szukaj słowa w całej bazie"
                style={[styles.input, { color: t.ink }]}
              />
            </View>
            {q !== '' && (
              <Txt kind="small" soft role="status">
                {list.length === LIMIT ? `Pierwsze ${LIMIT} wyników z całej bazy` : `W całej bazie: ${wordsN(list.length)}`}
              </Txt>
            )}
          </PageHeader>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: PAGE_WIDTH, alignSelf: 'center', paddingHorizontal: 22, paddingBottom: 40 },
  action: { alignSelf: 'flex-start' },
  jump: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: RADIUS.control, paddingHorizontal: 14, height: 52 },
  input: { flex: 1, height: '100%', fontFamily: FONT.regular, fontSize: 17 },
});
