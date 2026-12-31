import { StyleSheet, View } from 'react-native';

import { LEARNED_COLOR } from '@/constants/theme';
import { EVERY } from '@/lib/text';

import { BoxBadge, Icon, Txt } from './ui';

/** Zasady metody: krótko, bo wraca się do nich w trakcie nauki. */
export function Rules({ compact }: { compact?: boolean }) {
  return (
    <View style={styles.list}>
      <Rule badge={<BoxBadge box={1} size={30} />}>
        Każda nowa fiszka zaczyna w przegródce 1.
      </Rule>
      <Rule badge={<Icon name="move" size={26} />}>
        Znasz słowo od razu: fiszka idzie o jedną przegródkę dalej.
      </Rule>
      <Rule badge={<Icon name="back" size={26} />}>
        Nie znasz: z każdej przegródki wraca do 1. Pytam o nią, aż ją wpiszesz, a jutro sprawdzam jeszcze raz.
      </Rule>
      <Rule badge={<View style={styles.learned}><Icon name="check" size={20} color="#FFFFFF" /></View>}>
        Po dobrej odpowiedzi w przegródce 5 słowo jest nauczone i wychodzi z pudełka.
      </Rule>
      {!compact && (
        <View style={styles.table}>
          {[1, 2, 3, 4, 5].map((b) => (
            <View key={b} style={styles.row}>
              <BoxBadge box={b} size={30} />
              <Txt>powtarzasz {EVERY[b]}</Txt>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function Rule({ badge, children }: { badge: React.ReactNode; children: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <View style={styles.badge}>{badge}</View>
      <Txt style={styles.text}>{children}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  badge: { width: 30, alignItems: 'center' },
  text: { flex: 1 },
  learned: {
    width: 30, height: 30, borderRadius: 15, backgroundColor: LEARNED_COLOR, alignItems: 'center', justifyContent: 'center',
  },
  table: { marginTop: 10, gap: 10 },
});
