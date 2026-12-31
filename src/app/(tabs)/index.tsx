import { Redirect, router } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AboveTabs } from '@/components/above-tabs';
import { BoxStage } from '@/components/box-stage';
import { Rules } from '@/components/rules';
import { Button, Icon, IconButton, Txt } from '@/components/ui';
import { useTheme, WIDE } from '@/constants/theme';
import { boxCounts, isNewcomer, missingToPass, nextReviewIn, packCount, packStats, streak, todayQueue } from '@/lib/leitner';
import { cardsN, daysN, inDays, num, plural } from '@/lib/text';
import { useApp } from '@/store/app-store';

export default function Home() {
  const { state, today, words, saveFailed } = useApp();
  const t = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;

  if (isNewcomer(state)) return <Redirect href="/start" />;

  const queue = todayQueue(words, state, today);
  const fresh = queue.filter((w) => !state.cards[w.en].seen).length;
  const { all, due } = boxCounts(state.cards, today);
  const pack = packStats(words, state.cards, state.unlocked);
  const missing = missingToPass(pack, state.settings.passPercent);
  const goal = Math.ceil((pack.size * state.settings.passPercent) / 100);
  const run = streak(state.days, today);
  const started = state.days[today] !== undefined;

  let title = 'Na dziś wszystko';
  let text = '';
  if (queue.length) {
    const old = queue.length - fresh;
    const freshText = `${num(fresh)} ${plural(fresh, 'nowa', 'nowe', 'nowych')}`;
    title = `Na dziś ${cardsN(queue.length)}`;
    text = !old ? `${freshText}` : !fresh ? 'same powtórki' : `${freshText} i ${num(old)} do powtórki`;
  } else {
    const next = nextReviewIn(state.cards, today);
    text = next === null ? 'Zwiększ liczbę nowych słów w Ustawieniach.' : `Najbliższa powtórka ${inDays(next)}.`;
  }

  const box = (
    <BoxStage
      counts={all}
      due={due}
      label={{ title: `Pakiet ${state.unlocked}`, value: `${num(goal - missing)} z ${num(goal)} słów`, progress: (goal - missing) / goal }}
      onBox={(b) => router.push(`/przegrodka/${b}`)}
      onLabel={() => router.push(`/pakiet/${state.unlocked}`)}
    />
  );
  const start = queue.length > 0 && (
    <Button
      label={started ? 'Ucz się dalej' : 'Zacznij naukę'}
      onPress={() => router.push('/nauka')}
      style={wide ? styles.startWide : null}
    />
  );
  const warning = saveFailed && (
    <Txt kind="small" color={t.bad} role="alert">
      Ostatnia zmiana się nie zapisała. Zrób kopię postępu w Ustawieniach.
    </Txt>
  );

  if (wide) {
    return (
      <View style={styles.wide}>
        <View style={styles.wideBox}>{box}</View>
        <View style={styles.wideText}>
          <Txt kind="title" role="heading" style={styles.wideTitle}>
            {title}
          </Txt>
          <Txt style={styles.wideLead} soft>
            {text}
          </Txt>
          {start}
          {warning}
          <View style={[styles.rules, { borderTopColor: t.line }]}>
            <Rules compact />
          </View>
          <Txt soft>
            {state.unlocked < packCount(words)
              ? `Pakiet ${state.unlocked + 1} otworzy się, gdy ${num(goal)} słów z tego pakietu dojdzie do przegródki 5.`
              : 'To ostatni pakiet głównej drogi. Dalsze słownictwo jest na poziomie eksperckim.'}
            {run > 1 ? ` Uczysz się ${daysN(run)} z rzędu.` : ''}
          </Txt>
        </View>
      </View>
    );
  }
  return (
    <AboveTabs>
      <SafeAreaView edges={['top']} style={styles.phone}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Txt kind="title" role="heading" style={width < 380 && styles.titleNarrow}>
              {title}
            </Txt>
            <Txt soft>{text}</Txt>
            {warning}
          </View>
          {run > 1 && (
            <View style={styles.streak} accessible aria-label={`${daysN(run)} nauki z rzędu`}>
              <Icon name="flame" size={22} color={t.accent} />
              <Txt kind="strong">{num(run)}</Txt>
            </View>
          )}
          <IconButton icon="help" label="Jak działa pudełko" onPress={() => router.push('/zasady')} color={t.soft} />
        </View>
        {box}
        <View style={styles.footer}>{start}</View>
      </SafeAreaView>
    </AboveTabs>
  );
}

const styles = StyleSheet.create({
  phone: { flex: 1, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 22, paddingTop: 14, gap: 6 },
  headerText: { flex: 1, gap: 2 },
  titleNarrow: { fontSize: 27, lineHeight: 32 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 44 },
  footer: { paddingHorizontal: 22, paddingTop: 6, paddingBottom: 16 },
  wide: { flex: 1, flexDirection: 'row', width: '100%', maxWidth: 1240, alignSelf: 'center', paddingHorizontal: 32, gap: 40 },
  wideBox: { flex: 1.1 },
  wideText: { flex: 1, justifyContent: 'center', gap: 14, paddingBottom: 40 },
  wideTitle: { fontSize: 50, lineHeight: 54, letterSpacing: -1 },
  wideLead: { fontSize: 20, lineHeight: 27 },
  startWide: { alignSelf: 'flex-start', minWidth: 220, marginTop: 10 },
  rules: { borderTopWidth: 1, marginTop: 22, paddingTop: 24 },
});
