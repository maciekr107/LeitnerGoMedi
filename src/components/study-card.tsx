import { type ComponentProps, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { FONT, LEARNED_COLOR, ON_PAPER, PAINT, useTheme, WIDE } from '@/constants/theme';
import { INTERVALS, LEARNED, type Mode } from '@/lib/leitner';
import { inDays } from '@/lib/text';
import { ipaOf, type Word } from '@/lib/words';
import { useApp } from '@/store/app-store';

import { useSay } from './notice';
import { BoxBadge, Icon, IconButton, Paper, Txt } from './ui';

export type Result = {
  known: boolean;
  typed: string;
  from: number;
  to: number;
  /** Fiszka pokazana pierwszy raz w życiu. */
  fresh: boolean;
};

type Props = {
  word: Word;
  mode: Mode;
  box: number;
  fresh: boolean;
  /** Pytanie powtórzone po pomyłce: ćwiczenie, które nie rusza fiszki. */
  again: boolean;
  /** Napis nad pytaniem zamiast informacji, skąd jest fiszka. */
  label?: string;
  result: Result | null;
  note: string | null;
  input: ComponentProps<typeof TextInput>;
};

/** Enter nie zabiera fokusu z pola; react-native-web zna tylko starszą nazwę tej opcji. */
const KEEP_FOCUS: object = Platform.OS === 'web' ? { blurOnSubmit: false } : { submitBehavior: 'submit' };

export function StudyCard({ word, mode, box, fresh, again, label, result, note, input }: Props) {
  const t = useTheme();
  const accent = useApp().state.settings.accent;
  const meaning = word.pl.join(', ');
  const askPolish = mode === 'en-pl';
  const wide = useWindowDimensions().width >= WIDE;

  return (
    <Paper stripe={PAINT[box - 1]} style={styles.card}>
      <Lines color={t.rule} />
      <View style={styles.body}>
        <Animated.View key={`${word.en}${again}`} entering={FadeIn.duration(180)} style={styles.prompt}>
          <Txt kind="small" color={t.paperSoft}>
            {label ? label : again ? 'Jeszcze raz to samo słowo' : fresh ? 'Nowa fiszka' : `Z przegródki ${box}`}
          </Txt>
          {mode === 'listen' && !result ? (
            <Listen word={word} />
          ) : (
            <Txt
              color={t.paperInk}
              role="heading"
              lang={askPolish ? 'en' : 'pl'}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
              numberOfLines={3}
              style={[styles.question, wide && styles.questionWide, result && styles.asked]}>
              {askPolish ? word.en : meaning}
            </Txt>
          )}
          {!result && askPolish && <Sound word={word} ipa={ipaOf(word, accent)} />}
          {!result && mode === 'pl-en' && <Hint word={word} />}
        </Animated.View>

        {result ? (
          <Outcome word={word} result={result} again={again} askPolish={askPolish} ipa={ipaOf(word, accent)} />
        ) : (
          note && (
            <Txt kind="small" color={ON_PAPER.accent} role="status" style={styles.note}>
              {note}
            </Txt>
          )
        )}
        {/* Pole zostaje na ekranie także po odpowiedzi: klawiatura się nie chowa, a Enter idzie dalej. */}
        <TextInput
          {...input}
          {...KEEP_FOCUS}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          spellCheck={false}
          maxLength={80}
          aria-label={askPolish ? 'Tłumaczenie po polsku' : 'Słowo po angielsku'}
          placeholder={askPolish ? 'po polsku' : 'po angielsku'}
          placeholderTextColor="#5C7488"
          caretHidden={result !== null}
          style={[styles.input, { color: t.paperInk, borderBottomColor: ON_PAPER.accent }, result && styles.hidden]}
        />
      </View>
    </Paper>
  );
}

/** Linie do pisania, jak na prawdziwej fiszce. */
function Lines({ color }: { color: string }) {
  return (
    <View style={styles.lines} pointerEvents="none">
      {Array.from({ length: 12 }, (_, i) => (
        <View key={i} style={{ height: 1, marginTop: 35, backgroundColor: color }} />
      ))}
    </View>
  );
}

function Listen({ word }: { word: Word }) {
  const t = useTheme();
  const say = useSay();
  return (
    <View style={styles.listen}>
      <Pressable
        role="button"
        aria-label="Posłuchaj słowa"
        onPress={() => say(word.en)}
        style={({ pressed }) => [styles.speaker, { backgroundColor: ON_PAPER.accent, opacity: pressed ? 0.8 : 1 }]}>
        <Icon name="sound" size={34} color="#FFFFFF" />
      </Pressable>
      <IconButton icon="slow" label="Posłuchaj wolniej" onPress={() => say(word.en, { slow: true })} color={t.paperInk} background={t.rule} />
      <Txt color={t.paperInk} style={styles.listenText}>
        Wpisz słowo, które słyszysz.
      </Txt>
    </View>
  );
}

function Hint({ word }: { word: Word }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.hint}>
      {word.pos !== '' && (
        <Txt kind="small" color={t.paperSoft}>
          {word.pos}
        </Txt>
      )}
      {word.gloss !== '' &&
        (open ? (
          <Txt kind="small" color={t.paperInk} lang="en" style={styles.gloss}>
            {word.gloss}
          </Txt>
        ) : (
          <Pressable role="button" hitSlop={12} onPress={() => setOpen(true)}>
            <Txt kind="small" color={ON_PAPER.accent} style={styles.link}>
              Podpowiedź po angielsku
            </Txt>
          </Pressable>
        ))}
    </View>
  );
}

function SoundButtons({ word }: { word: Word }) {
  const t = useTheme();
  const say = useSay();
  return (
    <>
      <IconButton icon="sound" label={`Posłuchaj: ${word.en}`} onPress={() => say(word.en)} color={t.paperInk} background={t.rule} />
      <IconButton icon="slow" label="Posłuchaj wolniej" onPress={() => say(word.en, { slow: true })} color={t.paperInk} background={t.rule} />
    </>
  );
}

export function Sound({ word, ipa }: { word: Word; ipa: string }) {
  const t = useTheme();
  return (
    <View style={styles.sound}>
      <SoundButtons word={word} />
      {ipa !== '' && (
        <Txt kind="ipa" color={t.paperSoft}>
          /{ipa}/
        </Txt>
      )}
    </View>
  );
}

function Outcome({ word, result, again, askPolish, ipa }: { word: Word; result: Result; again: boolean; askPolish: boolean; ipa: string }) {
  const t = useTheme();
  const { known, typed, from, to, fresh } = result;
  // Wyrażenia medyczne bywają długie: mniejszy krój i kilka wierszy zamiast uciętej odpowiedzi.
  const long = askPolish || word.en.length > 14;
  const tone = known ? ON_PAPER.good : fresh ? t.paperInk : ON_PAPER.bad;
  return (
    <Animated.View entering={FadeIn.duration(140)} style={styles.outcome} aria-live="polite">
      <View style={styles.verdict}>
        {known && <Icon name="check" size={20} color={tone} />}
        <Txt kind="strong" color={tone}>
          {known ? 'Dobrze' : fresh ? 'Zapamiętaj to słowo' : 'Nie tym razem'}
        </Txt>
        {!known && typed !== '' && (
          <Txt kind="small" color={t.paperSoft} style={styles.struck} numberOfLines={1}>
            {typed}
          </Txt>
        )}
      </View>
      <View style={styles.answerRow}>
        <Txt
          color={t.paperInk}
          lang={askPolish ? 'pl' : 'en'}
          adjustsFontSizeToFit
          minimumFontScale={0.5}
          numberOfLines={long ? 3 : 1}
          style={[styles.answer, long && styles.answerLong]}>
          {askPolish ? word.pl.join(', ') : word.en}
        </Txt>
        <SoundButtons word={word} />
      </View>
      {ipa !== '' && (
        <Txt kind="ipa" color={t.paperSoft}>
          /{ipa}/
        </Txt>
      )}
      <View style={styles.move}>
        {again ? (
          <>
            <BoxBadge box={1} size={26} />
            <Txt kind="small" color={t.paperInk} style={styles.moveText}>
              {known ? 'Zostaje w przegródce 1. Sprawdzę ją jutro.' : 'Za chwilę zapytam jeszcze raz.'}
            </Txt>
          </>
        ) : (
          <>
            {from !== to && <BoxBadge box={from} size={26} />}
            {from !== to && <Icon name="move" size={20} color={t.paperSoft} />}
            {to === LEARNED ? (
              <View style={styles.learned}>
                <Icon name="check" size={17} color="#FFFFFF" />
              </View>
            ) : (
              <BoxBadge box={to} size={26} />
            )}
            <Txt kind="small" color={t.paperInk} style={styles.moveText}>
              {to === LEARNED
                ? 'Nauczone. Fiszka wychodzi z pudełka.'
                : known
                  ? `Powtórka ${inDays(INTERVALS[to])}.`
                  : 'Zapytam jeszcze raz za chwilę i jutro.'}
            </Txt>
          </>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, maxHeight: 420, overflow: 'hidden' },
  lines: { position: 'absolute', left: 0, right: 0, top: 44 },
  body: { flex: 1, paddingHorizontal: 22, paddingTop: 14, paddingBottom: 20 },
  prompt: { gap: 4 },
  question: { fontFamily: FONT.bold, fontSize: 30, lineHeight: 36, letterSpacing: -0.4 },
  questionWide: { fontSize: 40, lineHeight: 47, letterSpacing: -0.8 },
  hint: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 2 },
  gloss: { flexBasis: '100%' },
  link: { textDecorationLine: 'underline' },
  note: { marginTop: 'auto', paddingTop: 8 },
  input: {
    marginTop: 'auto', height: 54, fontFamily: FONT.medium, fontSize: 28, borderBottomWidth: 2.5, padding: 0,
  },
  hidden: { position: 'absolute', opacity: 0, height: 1, left: 0, bottom: 0, width: 1 },
  // Po odpowiedzi najważniejsze jest słowo, więc pytanie ustępuje mu miejsca.
  asked: { fontFamily: FONT.medium, fontSize: 21, lineHeight: 26, letterSpacing: 0 },
  outcome: { marginTop: 'auto', gap: 5 },
  answerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  answerLong: { fontSize: 26, lineHeight: 31 },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  struck: { textDecorationLine: 'line-through', flexShrink: 1 },
  answer: { flex: 1, fontFamily: FONT.bold, fontSize: 38, lineHeight: 44, letterSpacing: -0.6 },
  sound: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  move: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4, minHeight: 28 },
  moveText: { flex: 1 },
  learned: {
    width: 26, height: 26, borderRadius: 13, backgroundColor: LEARNED_COLOR, alignItems: 'center', justifyContent: 'center',
  },
  listen: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginTop: 6 },
  speaker: { width: 72, height: 72, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  listenText: { flexBasis: '100%' },
});
