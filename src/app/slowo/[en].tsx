import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { goBack, Sheet } from '@/components/page';
import { Sound } from '@/components/study-card';
import { BoxBadge, Button, Paper, Txt } from '@/components/ui';
import { FONT, PAINT, RADIUS, useTheme } from '@/constants/theme';
import { isExpert, LEARNED } from '@/lib/leitner';
import { EVERY, inDays, num, plural } from '@/lib/text';
import { ipaOf, PACKS } from '@/lib/words';
import { useApp } from '@/store/app-store';

/** Jedno słowo: cała fiszka, jej miejsce w pudełku i poprawa tłumaczenia. */
export default function WordSheet() {
  const { en } = useLocalSearchParams<{ en: string }>();
  const { state, today, words, editWord } = useApp();
  const t = useTheme();
  const word = words.find((w) => w.en === en);
  const [text, setText] = useState(() => word?.pl.join(', ') ?? '');
  if (!word) return <Sheet title="Nie ma takiego słowa">{null}</Sheet>;

  const card = state.cards[word.en];
  const edited = state.edits[word.en] !== undefined;
  const list = text.split(',').map((x) => x.trim().slice(0, 80)).filter(Boolean).slice(0, 10);
  const changed = list.length > 0 && list.join('|') !== word.pl.join('|');

  const title = PACKS.get(word.pack)?.title ?? '';
  const pack = isExpert(word.pack) ? title : `Pakiet ${word.pack}: ${title}`;

  return (
    <Sheet title={pack}>
      <Paper stripe={card && card.box !== LEARNED ? PAINT[card.box - 1] : undefined} style={styles.card}>
        <View style={styles.body}>
          <Txt color={t.paperInk} lang="en" style={styles.word}>
            {word.en}
          </Txt>
          <Sound word={word} ipa={ipaOf(word, state.settings.accent)} />
          <Txt color={t.paperInk} style={styles.meaning}>
            {word.pl.join(', ')}
          </Txt>
          {(word.pos !== '' || word.gloss !== '') && (
            <Txt kind="small" color={t.paperSoft}>
              {word.pos}
              {word.pos && word.gloss ? ', ' : ''}
              {word.gloss !== '' && <Txt kind="small" color={t.paperSoft} lang="en">{word.gloss}</Txt>}
            </Txt>
          )}
        </View>
      </Paper>
      <View style={styles.place}>
        {card && card.box !== LEARNED && <BoxBadge box={card.box} size={28} />}
        <Txt style={styles.placeText}>
          {!card
            ? 'Jeszcze poza pudełkiem.'
            : card.box === LEARNED
              ? 'Nauczone. Fiszka przeszła całe pudełko.'
              : `Przegródka ${card.box}, ${EVERY[card.box]}. Powtórka ${inDays(card.due - today)}.`}
          {card && card.ok + card.bad > 0
            ? ` Dobrze ${num(card.ok)}, ${num(card.bad)} ${plural(card.bad, 'pomyłka', 'pomyłki', 'pomyłek')}.`
            : ''}
        </Txt>
      </View>
      <View style={styles.edit}>
        <Txt kind="strong" nativeID="tlumaczenia">
          Popraw tłumaczenie
        </Txt>
        <TextInput
          value={text}
          onChangeText={setText}
          aria-labelledby="tlumaczenia"
          autoCapitalize="none"
          maxLength={300}
          multiline
          style={[styles.input, { color: t.ink, backgroundColor: t.sheet, borderColor: t.line }]}
        />
        <Txt kind="small" soft>
          Kilka znaczeń oddziel przecinkami. Każde z nich będzie dobrą odpowiedzią.
        </Txt>
        <View style={styles.actions}>
          <Button
            label="Zapisz"
            disabled={!changed}
            onPress={() => {
              editWord(word.en, list);
              goBack();
            }}
            style={styles.grow}
          />
          {edited && (
            <Button
              kind="plain"
              label="Przywróć z bazy"
              onPress={() => {
                editWord(word.en, null);
                setText(word.base.join(', '));
              }}
              style={styles.grow}
            />
          )}
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden' },
  body: { padding: 20, gap: 8 },
  word: { fontFamily: FONT.bold, fontSize: 36, lineHeight: 42, letterSpacing: -0.6 },
  meaning: { fontFamily: FONT.medium, fontSize: 20, lineHeight: 26 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  placeText: { flex: 1 },
  edit: { gap: 8 },
  input: {
    borderWidth: 1.5, borderRadius: RADIUS.control, padding: 14, minHeight: 54, fontFamily: FONT.regular, fontSize: 17,
  },
  actions: { flexDirection: 'row', gap: 12, marginTop: 4 },
  grow: { flex: 1 },
});
