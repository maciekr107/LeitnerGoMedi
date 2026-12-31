import { Redirect, useLocalSearchParams } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PAGE_WIDTH, PageHeader } from '@/components/page';
import { BoxBadge, Txt } from '@/components/ui';
import { WordRow } from '@/components/word-row';
import { isDue } from '@/lib/leitner';
import { cardsN, EVERY, num } from '@/lib/text';
import { useApp } from '@/store/app-store';

/** Zaglądamy do jednej przegródki: co w niej leży i kiedy wróci. */
export default function BoxScreen() {
  const box = Number(useLocalSearchParams<{ nr: string }>().nr);
  const { state, today, words } = useApp();
  if (![1, 2, 3, 4, 5].includes(box)) return <Redirect href="/" />;

  const list = words
    .filter((w) => state.cards[w.en]?.box === box)
    .sort((a, b) => state.cards[a.en].due - state.cards[b.en].due);
  const due = list.filter((w) => isDue(state.cards[w.en], today)).length;

  return (
    <SafeAreaView style={styles.screen}>
      <FlatList
        data={list}
        keyExtractor={(w) => w.en}
        renderItem={({ item }) => <WordRow word={item} showDue />}
        contentContainerStyle={styles.content}
        initialNumToRender={16}
        ListHeaderComponent={
          <PageHeader title={`Przegródka ${box}`} badge={<BoxBadge box={box} size={34} />}>
            <Txt soft>
              Powtarzasz ją {EVERY[box]}. {list.length ? `${cardsN(list.length)}, na dziś ${num(due)}.` : ''}
            </Txt>
          </PageHeader>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Txt kind="strong">Tu jeszcze pusto</Txt>
            <Txt soft>
              {box === 1
                ? 'Nowe fiszki wpadną tu z kolejną dzienną porcją.'
                : `Fiszka trafi tu po dobrej odpowiedzi w przegródce ${box - 1}.`}
            </Txt>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: PAGE_WIDTH, alignSelf: 'center', paddingHorizontal: 22, paddingBottom: 40 },
  empty: { paddingVertical: 28, gap: 6 },
});
