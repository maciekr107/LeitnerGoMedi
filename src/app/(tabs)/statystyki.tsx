import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { TabPage } from '@/components/page';
import { StackBar } from '@/components/stack-bar';
import { BoxBadge, Icon, Txt } from '@/components/ui';
import { WordRow } from '@/components/word-row';
import { FONT, LEARNED_COLOR, PAINT, RADIUS, useTheme } from '@/constants/theme';
import { boxCounts, isExpert, LEARNED, streak } from '@/lib/leitner';
import { dayLabel, daysN, EVERY, num, plural } from '@/lib/text';
import { useApp } from '@/store/app-store';

const DAYS = 30;

export default function Stats() {
  const { state, today, words } = useApp();
  const t = useTheme();
  const narrow = useWindowDimensions().width < 560;
  const { all } = boxCounts(state.cards, today);
  const inBox = all[1] + all[2] + all[3] + all[4] + all[5];

  // Ile z głównej drogi jest już dobrze utrwalone; poziom ekspercki się nie liczy, bo każdy wybiera z niego co innego.
  const main = words.filter((w) => !isExpert(w.pack));
  const percent = Math.round((main.filter((w) => (state.cards[w.en]?.box ?? 0) >= 4).length / main.length) * 100);
  // Pasek obejmuje główną drogę i te słowa eksperckie, które są już w nauce.
  const outside = main.filter((w) => !state.cards[w.en]).length;

  const sum = Object.values(state.days).reduce((a, d) => ({ ok: a.ok + d.ok, bad: a.bad + d.bad }), { ok: 0, bad: 0 });
  const answers = sum.ok + sum.bad;
  const run = streak(state.days, today);
  const hardest = words
    .filter((w) => (state.cards[w.en]?.bad ?? 0) > 1 && state.cards[w.en].box !== LEARNED)
    .sort((a, b) => state.cards[b.en].bad - state.cards[a.en].bad)
    .slice(0, 8);

  const days = Array.from({ length: DAYS }, (_, i) => today - DAYS + 1 + i);
  const total = (d: number) => {
    const x = state.days[d];
    return x ? x.ok + x.bad + x.fresh : 0;
  };
  const top = Math.max(10, ...days.map(total));

  return (
    <TabPage title="Statystyki">
      <View style={[styles.hero, narrow && styles.heroNarrow]}>
        <Txt style={[styles.big, narrow && styles.bigNarrow]} color={t.accent}>
          {percent}%
        </Txt>
        <Txt style={styles.heroText}>
          {percent
            ? 'słownictwa z głównej drogi masz już w przegródkach 4 i 5 albo nauczone.'
            : 'Gdy pierwsze słowa dojdą do przegródki 4, zobaczysz tu, jaką część głównej drogi masz utrwaloną.'}
        </Txt>
      </View>

      <View style={styles.facts}>
        <Fact label="Nauczone" value={num(all[LEARNED])} />
        <Fact label="W pudełku" value={num(inBox)} />
        <Fact label="Dobre odpowiedzi" value={answers ? `${Math.round((sum.ok / answers) * 100)}%` : 'jeszcze brak'} />
        <Fact label="Nauka z rzędu" value={daysN(run)} />
      </View>

      <Txt kind="heading" role="heading" style={styles.heading}>
        Gdzie są twoje słowa
      </Txt>
      <StackBar boxes={[outside, ...all.slice(1)]} height={20} />
      <View style={styles.legend}>
        {[1, 2, 3, 4, 5].map((b) => (
          <View key={b} style={styles.legendRow}>
            <BoxBadge box={b} />
            <Txt style={styles.legendText}>{EVERY[b]}</Txt>
            <Txt kind="strong">{num(all[b])}</Txt>
          </View>
        ))}
        <View style={styles.legendRow}>
          <View style={styles.learned}>
            <Icon name="check" size={16} color="#FFFFFF" />
          </View>
          <Txt style={styles.legendText}>nauczone, poza pudełkiem</Txt>
          <Txt kind="strong">{num(all[LEARNED])}</Txt>
        </View>
      </View>

      <Txt kind="heading" role="heading" style={styles.heading}>
        Ostatnie 30 dni
      </Txt>
      <View style={styles.keys}>
        <Key color={PAINT[3]} label="dobrze" />
        <Key color={PAINT[1]} label="nowe słowa" />
        <Key color={PAINT[0]} label="wróciły do 1" />
      </View>
      <View
        accessible
        aria-label={`Odpowiedzi w ostatnich ${DAYS} dniach, najwięcej jednego dnia: ${num(Math.max(...days.map(total)))}`}
        style={[styles.chart, { borderBottomColor: t.soft }]}>
        {days.map((d) => {
          const x = state.days[d] ?? { ok: 0, bad: 0, fresh: 0 };
          return (
            <View key={d} style={styles.column}>
              <View style={[styles.piece, { height: `${(x.bad / top) * 100}%`, backgroundColor: PAINT[0] }]} />
              <View style={[styles.piece, { height: `${(x.fresh / top) * 100}%`, backgroundColor: PAINT[1] }]} />
              <View style={[styles.piece, { height: `${(x.ok / top) * 100}%`, backgroundColor: PAINT[3] }]} />
            </View>
          );
        })}
      </View>
      <View style={styles.axis}>
        <Txt kind="small" soft>
          {dayLabel(days[0])}
        </Txt>
        <Txt kind="small" soft>
          dziś
        </Txt>
      </View>

      {hardest.length > 0 && (
        <>
          <Txt kind="heading" role="heading" style={styles.heading}>
            Najczęściej wracają do przegródki 1
          </Txt>
          <View style={[styles.list, { backgroundColor: t.sheet }]}>
            {hardest.map((w) => {
              const n = state.cards[w.en].bad;
              return <WordRow key={w.en} word={w} extra={`${num(n)} ${plural(n, 'pomyłka', 'pomyłki', 'pomyłek')}`} />;
            })}
          </View>
        </>
      )}
    </TabPage>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Txt kind="small" soft>
        {label}
      </Txt>
      <Txt kind="heading">{value}</Txt>
    </View>
  );
}

function Key({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.key}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <Txt kind="small">{label}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 22, marginTop: 4 },
  heroNarrow: { flexDirection: 'column', alignItems: 'flex-start', gap: 4 },
  heroText: { flexShrink: 1, maxWidth: 420, fontSize: 18, lineHeight: 25 },
  big: { fontFamily: FONT.bold, fontSize: 92, lineHeight: 96, letterSpacing: -3 },
  bigNarrow: { fontSize: 76, lineHeight: 80 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16, marginTop: 10 },
  fact: { width: '25%', minWidth: 150 },
  heading: { marginTop: 26 },
  legend: { gap: 10 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 12, maxWidth: 420 },
  legendText: { flex: 1 },
  learned: {
    width: 24, height: 24, borderRadius: 12, backgroundColor: LEARNED_COLOR, alignItems: 'center', justifyContent: 'center',
  },
  keys: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 4 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  swatch: { width: 14, height: 14, borderRadius: 4 },
  chart: { flexDirection: 'row', gap: 3, height: 150, borderBottomWidth: 1.5 },
  column: { flex: 1, justifyContent: 'flex-end' },
  piece: { width: '100%' },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -6 },
  list: { borderRadius: RADIUS.control, paddingHorizontal: 14 },
});
