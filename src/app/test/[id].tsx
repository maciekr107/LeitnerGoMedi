import * as Haptics from 'expo-haptics';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useEffect, useEffectEvent, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useSay } from '@/components/notice';
import { goBack } from '@/components/page';
import { StudyCard } from '@/components/study-card';
import { Button, IconButton, Txt } from '@/components/ui';
import { WordRow } from '@/components/word-row';
import { RADIUS, useTheme } from '@/constants/theme';
import { checkEnglish, checkPolish, indexByEnglish, nudge } from '@/lib/answers';
import { packCount, TRIAL_SIZE, trialWords } from '@/lib/leitner';
import { nudgeText } from '@/lib/text';
import type { Word } from '@/lib/words';
import { useApp } from '@/store/app-store';
import { useTrialLock } from '@/store/trial-lock';

type Stage = { at: 'ask'; list: Word[]; index: number } | { at: 'passed' } | { at: 'failed'; word: Word; typed: string };

/** Test przeskoku: pięć słów bez pomyłki otwiera wybrany pakiet. */
export default function Trial() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { state, words, startTrial, passTrial } = useApp();
  const t = useTheme();
  const lock = useTrialLock();
  const [stage, setStage] = useState<Stage | null>(null);

  const open = id <= state.unlocked && stage?.at !== 'passed';
  if (!Number.isInteger(id) || id < 2 || id > packCount(words) || open) return <Redirect href="/pakiety" />;

  if (stage?.at === 'ask') {
    const { list, index } = stage;
    return (
      <Question
        key={index}
        word={list[index]}
        number={index + 1}
        onAnswer={(known, typed) => {
          if (Platform.OS !== 'web') {
            const { Success, Warning } = Haptics.NotificationFeedbackType;
            Haptics.notificationAsync(known ? Success : Warning);
          }
          if (!known) return setStage({ at: 'failed', word: list[index], typed });
          if (index + 1 < list.length) return setStage({ at: 'ask', list, index: index + 1 });
          passTrial(id);
          setStage({ at: 'passed' });
        }}
      />
    );
  }

  if (stage?.at === 'passed') {
    return (
      <Message title={`Pakiet ${id} otwarty`}>
        <Txt>
          {TRIAL_SIZE} na {TRIAL_SIZE}. Od teraz nowe słowa przychodzą z pakietu {id}. Do pominiętych wrócisz, kiedy zechcesz, w Pakietach.
        </Txt>
        <Button label="Przejdź do pudełka" onPress={() => router.replace('/')} style={styles.button} />
      </Message>
    );
  }

  if (stage?.at === 'failed') {
    return (
      <Message title="Tym razem się nie udało">
        <Txt>
          {stage.typed ? `Twoja odpowiedź: ${stage.typed}. ` : ''}Poprawna jest tutaj:
        </Txt>
        <View style={[styles.word, { backgroundColor: t.sheet }]}>
          <WordRow word={stage.word} />
        </View>
        {lock && <Txt>Następna próba o {lock}. Do tego czasu ucz się słów z pudełka.</Txt>}
        <Button label="Wróć" onPress={goBack} style={styles.button} />
      </Message>
    );
  }

  return (
    <Message title={`Przeskok do pakietu ${id}`}>
      <Txt>
        Dostaniesz {TRIAL_SIZE} losowych słów z pakietu {id - 1}. Jeśli wpiszesz wszystkie bez pomyłki, otworzy się pakiet {id}.
      </Txt>
      <Txt soft>Masz jedną próbę na godzinę. Pomyłka albo wyjście w trakcie kończy test.</Txt>
      {lock && <Txt kind="strong">Następna próba o {lock}.</Txt>}
      <View style={styles.row}>
        <Button
          label="Zacznij test"
          disabled={lock !== null}
          onPress={() => {
            startTrial();
            setStage({ at: 'ask', list: trialWords(words, id), index: 0 });
          }}
        />
        <Button kind="plain" label="Wróć" onPress={goBack} />
      </View>
    </Message>
  );
}

function Message({ title, children }: React.PropsWithChildren<{ title: string }>) {
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.message}>
        <Txt kind="title" role="heading">
          {title}
        </Txt>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

type QuestionProps = { word: Word; number: number; onAnswer: (known: boolean, typed: string) => void };
function Question({ word, number, onAnswer }: QuestionProps) {
  const { state, words } = useApp();
  const { mode, autoplay } = state.settings;
  const say = useSay();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [text, setText] = useState('');
  const [note, setNote] = useState<string | null>(null);

  const greet = useEffectEvent(() => {
    if (mode === 'listen') say(word.en);
    else if (mode === 'en-pl' && autoplay) say(word.en, { auto: true });
  });
  useEffect(() => {
    greet();
    input.current?.focus();
  }, []);

  function submit() {
    const typed = text.trim();
    if (!typed) return setNote('Wpisz słowo albo wybierz „Nie wiem”.');
    const good = mode === 'en-pl' ? checkPolish(typed, word) : checkEnglish(typed, word);
    const hint = good ? null : nudge(typed, word, indexByEnglish(words), mode);
    if (hint) return setNote(nudgeText(hint, word));
    onAnswer(good, typed);
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior="padding" style={styles.question}>
        <View style={styles.bar}>
          <IconButton icon="close" label="Przerwij test" onPress={goBack} />
          <Txt kind="strong" style={styles.count}>
            {number} z {TRIAL_SIZE}
          </Txt>
          <View style={styles.barEnd} />
        </View>
        <View style={styles.card}>
          <StudyCard
            word={word}
            mode={mode}
            box={5}
            fresh={false}
            again={false}
            label="Test przeskoku"
            result={null}
            note={note}
            input={{
              ref: input,
              value: text,
              onChangeText: (v) => {
                setText(v);
                setNote(null);
              },
              onSubmitEditing: submit,
              returnKeyType: 'done',
              autoFocus: true,
            }}
          />
        </View>
        <View style={styles.actions}>
          <Button label="Sprawdź" onPress={submit} style={styles.grow} />
          <Button kind="plain" label="Nie wiem" onPress={() => onAnswer(false, '')} style={styles.grow} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  message: { width: '100%', maxWidth: 560, alignSelf: 'center', padding: 24, gap: 16, flexGrow: 1, justifyContent: 'center' },
  button: { alignSelf: 'flex-start', minWidth: 220 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  word: { borderRadius: RADIUS.control, paddingHorizontal: 14 },
  question: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 12 },
  bar: { flexDirection: 'row', alignItems: 'center', marginLeft: -10 },
  barEnd: { width: 34 },
  count: { flex: 1, textAlign: 'center' },
  card: { flex: 1, maxHeight: 420, minHeight: 200 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 14 },
  grow: { flex: 1 },
});
