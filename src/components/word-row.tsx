import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { LEARNED_COLOR, useTheme } from '@/constants/theme';
import { LEARNED } from '@/lib/leitner';
import { inDays } from '@/lib/text';
import { ipaOf, type Word } from '@/lib/words';
import { useApp } from '@/store/app-store';

import { useSay } from './notice';
import { BoxBadge, Icon, IconButton, Txt } from './ui';

/** Wiersz listy: odsłuch, słowo ze znaczeniem i miejsce w pudełku. Dotknięcie otwiera szczegóły. */
export function WordRow({ word, showDue, extra }: { word: Word; showDue?: boolean; extra?: string }) {
  const { state, today } = useApp();
  const t = useTheme();
  const say = useSay();
  const card = state.cards[word.en];
  const ipa = ipaOf(word, state.settings.accent);
  return (
    <View style={[styles.row, { borderBottomColor: t.line }]}>
      <IconButton icon="sound" label={`Posłuchaj: ${word.en}`} onPress={() => say(word.en)} color={t.accent} />
      <Pressable role="link" onPress={() => router.push({ pathname: '/slowo/[en]', params: { en: word.en } })} style={styles.main}>
        <View style={styles.text}>
          <View style={styles.head}>
            <Txt kind="strong" lang="en">
              {word.en}
            </Txt>
            {ipa !== '' && !extra && (
              <Txt kind="ipa" soft numberOfLines={1} style={styles.ipa}>
                /{ipa}/
              </Txt>
            )}
          </View>
          <Txt kind="small" soft numberOfLines={2}>
            {word.pl.join(', ')}
          </Txt>
        </View>
        {card && showDue && (
          <Txt kind="small" soft>
            {inDays(card.due - today)}
          </Txt>
        )}
        {extra && (
          <Txt kind="small" color={t.bad}>
            {extra}
          </Txt>
        )}
        {card &&
          !showDue &&
          (card.box === LEARNED ? (
            <View style={styles.learned} aria-label="Nauczone">
              <Icon name="check" size={16} color="#FFFFFF" />
            </View>
          ) : (
            <BoxBadge box={card.box} />
          ))}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, minHeight: 66 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingLeft: 6 },
  text: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  ipa: { flexShrink: 1, fontSize: 14 },
  learned: {
    width: 24, height: 24, borderRadius: 12, backgroundColor: LEARNED_COLOR, alignItems: 'center', justifyContent: 'center',
  },
});
