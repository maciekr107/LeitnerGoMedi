import * as Haptics from 'expo-haptics';
import { Redirect, router } from 'expo-router';
import { type ComponentRef, type RefObject, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BoxStage } from '@/components/box-stage';
import { Flight, type FlightPath } from '@/components/flight';
import { boxSlot } from '@/components/leitner-box';
import { useSay } from '@/components/notice';
import { SideBox, sideSlot } from '@/components/side-box';
import { type Result, StudyCard } from '@/components/study-card';
import { Summary, type Tally } from '@/components/summary';
import { Button, IconButton, Txt } from '@/components/ui';
import { LEARNED_COLOR, PAINT, WIDE } from '@/constants/theme';
import { checkEnglish, checkPolish, indexByEnglish, nudge } from '@/lib/answers';
import { boxCounts, LEARNED, missingToPass, packStats, requeue, review, type State, todayQueue } from '@/lib/leitner';
import { nudgeText, num } from '@/lib/text';
import { useApp } from '@/store/app-store';

type Item = { en: string; again: boolean };
type ViewRef = ComponentRef<typeof View>;

export default function Study() {
  const { state, today, words } = useApp();
  const [first] = useState<Item[]>(() => todayQueue(words, state, today).map((w) => ({ en: w.en, again: false })));
  return first.length ? <Session first={first} /> : <Redirect href="/" />;
}

const buzz = (type: Haptics.NotificationFeedbackType) => {
  if (Platform.OS !== 'web') Haptics.notificationAsync(type);
};

function Session({ first }: { first: Item[] }) {
  const { state, today, words, answer, acceptAnyway } = useApp();
  const say = useSay();
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;
  const { mode, autoplay } = state.settings;

  const byEn = useMemo(() => new Map(words.map((w) => [w.en, w])), [words]);

  const [queue, setQueue] = useState(first);
  const [text, setText] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [result, setResult] = useState<(Result & { before: State }) | null>(null);
  const [flight, setFlight] = useState<FlightPath | null>(null);
  const [tally, setTally] = useState<Tally>({ ok: 0, bad: 0, fresh: 0, learned: 0, back: [], opened: null });
  const [height, setHeight] = useState(0);

  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const root = useRef<ViewRef>(null);
  const card = useRef<ViewRef>(null);
  const boxView = useRef<ViewRef>(null);
  const place = useRef({ x: 0, y: 0, width: 0 });

  const item = queue[0];
  const word = item && byEn.get(item.en);
  const onStage = item ? state.cards[item.en] : undefined;

  // W trybie słuchania słowo brzmi, zanim się je zobaczy; przy angielskim pytaniu, jeśli tak ustawiono.
  const greet = useEffectEvent(() => {
    if (!word) return;
    if (mode === 'listen') say(word.en);
    else if (mode === 'en-pl' && autoplay) say(word.en, { auto: true });
  });
  const turn = `${item?.en}|${item?.again}|${queue.length}`;
  useEffect(() => {
    greet();
    input.current?.focus();
  }, [turn]);

  if (!item || !word || !onStage) {
    return <Summary tally={tally} />;
  }

  const box = result ? result.from : onStage.box;
  const fresh = result ? result.fresh : !onStage.seen;

  function finish(known: boolean, typed: string) {
    const to = item.again ? 1 : review(onStage!, known, today).box;
    setResult({ known, typed, from: onStage!.box, to, fresh: !item.again && !onStage!.seen, before: state });
    setNote(null);
    if (!item.again) answer(item.en, known);
    buzz(known ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
    if (autoplay) say(item.en, { auto: true });
    input.current?.focus();
  }

  function submit() {
    if (result) return next();
    const typed = text.trim();
    if (!typed) return setNote(fresh ? 'Wpisz słowo albo wybierz „Nie znam”.' : 'Wpisz słowo albo wybierz „Nie wiem”.');
    const good = mode === 'en-pl' ? checkPolish(typed, word!) : checkEnglish(typed, word!);
    const hint = good ? null : nudge(typed, word!, indexByEnglish(words), mode);
    if (hint) return setNote(nudgeText(hint, word!));
    finish(good, typed);
  }

  /** Uczeń zna tłumaczenie, którego nie ma w bazie. */
  function accept() {
    if (!result) return;
    acceptAnyway(result.before, item.en);
    setResult({ ...result, known: true, to: review(result.before.cards[item.en], true, today).box });
    input.current?.focus();
  }

  function next() {
    if (!result) return;
    const { known, to } = result;
    launch(to);
    if (!item.again) {
      const opened = state.unlocked > result.before.unlocked ? state.unlocked : null;
      setTally((s) => ({
        ok: s.ok + (known ? 1 : 0),
        bad: s.bad + (!known && !result.fresh ? 1 : 0),
        fresh: s.fresh + (!known && result.fresh ? 1 : 0),
        learned: s.learned + (to === LEARNED ? 1 : 0),
        back: known ? s.back : [...s.back, item.en],
        opened: opened ?? s.opened,
      }));
    }
    setQueue((q) => (known ? q.slice(1) : requeue(q.slice(1), { en: item.en, again: true })));
    setResult(null);
    setText('');
  }

  function launch(to: number) {
    const measure = (ref: RefObject<ViewRef | null>) =>
      new Promise<{ x: number; y: number; w: number; h: number }>((done) =>
        ref.current?.measureInWindow((x, y, w, h) => done({ x, y, w, h })),
      );
    const path = { id: Date.now(), text: word!.en, stripe: to === LEARNED ? LEARNED_COLOR : PAINT[to - 1], turn: !wide };
    Promise.all([measure(root), measure(card), measure(boxView)]).then(([r, c, b]) => {
      const k = Math.min(to, 5) - 1;
      const slot = wide ? boxSlot(k, place.current.width) : sideSlot(k, b.w);
      const at = wide ? place.current : { x: 0, y: 0 };
      // Nauczona fiszka nie wpada do pudełka, tylko odlatuje nad nim.
      const y = to === LEARNED ? -120 : at.y + slot.y;
      setFlight({
        ...path,
        from: { x: c.x - r.x, y: c.y - r.y, w: c.w, h: c.h },
        to: { x: b.x - r.x + at.x + slot.x, y: b.y - r.y + y, size: slot.size },
      });
    });
  }

  // Fiszki w ręku i w locie nie ma jeszcze w pudełku: licznik rośnie dopiero, gdy wpadnie.
  const { all, due } = boxCounts(state.cards, today);
  const shown = [...all];
  shown[state.cards[item.en].box]--;
  if (!result && !item.again) due[onStage.box]--;
  if (flight) {
    const landing = PAINT.indexOf(flight.stripe as (typeof PAINT)[number]) + 1;
    if (landing > 0) shown[landing]--;
  }
  const pack = packStats(words, state.cards, state.unlocked);
  const goal = Math.ceil((pack.size * state.settings.passPercent) / 100);
  const done = goal - missingToPass(pack, state.settings.passPercent);

  const actions = result ? (
    <>
      <Button label="Dalej" onPress={next} style={styles.grow} />
      {!result.known && result.typed !== '' && !item.again && (
        <Button kind="plain" label="Zalicz mimo to" onPress={accept} style={styles.grow} />
      )}
    </>
  ) : (
    <>
      <Button label="Sprawdź" onPress={submit} style={styles.grow} />
      <Button kind="plain" label={fresh ? 'Nie znam' : 'Nie wiem'} onPress={() => finish(false, '')} style={styles.grow} />
    </>
  );

  const sideWidth = Math.min(width - 40, 460);
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <View ref={root} collapsable={false} style={[styles.screen, wide && styles.wide]} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
          {wide && (
            <View ref={boxView} collapsable={false} style={styles.wideBox}>
              <BoxStage
                counts={shown}
                due={due}
                label={{ title: `Pakiet ${state.unlocked}`, value: `${num(done)} z ${num(goal)} słów`, progress: done / goal }}
                onPlace={(p) => {
                  place.current = p;
                }}
              />
            </View>
          )}
          <View style={wide ? styles.widePanel : styles.panel}>
            <View style={styles.bar}>
              <IconButton icon="close" label="Zakończ naukę" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
              <Txt kind="strong" style={styles.left}>
                {queue.length === 1 ? 'Ostatnia fiszka' : `Zostało ${num(queue.length)}`}
              </Txt>
              <View style={styles.barEnd} />
            </View>
            {!wide && height > 430 && (
              <View ref={boxView} collapsable={false} style={styles.side}>
                <SideBox width={sideWidth} counts={shown} active={box} />
              </View>
            )}
            <View ref={card} collapsable={false} style={[styles.card, wide && styles.cardWide]}>
              <StudyCard
                word={word}
                mode={mode}
                box={box}
                fresh={fresh}
                again={item.again}
                result={result}
                note={note}
                input={{
                  ref: input,
                  value: text,
                  onChangeText: (v) => {
                    if (result) return;
                    setText(v);
                    setNote(null);
                  },
                  onSubmitEditing: submit,
                  returnKeyType: result ? 'next' : 'done',
                  autoFocus: true,
                }}
              />
            </View>
            <View style={styles.actions}>{actions}</View>
          </View>
          {flight && <Flight key={flight.id} path={flight} onLand={(id) => setFlight((f) => (f?.id === id ? null : f))} />}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  panel: { flex: 1, paddingHorizontal: 20, paddingBottom: 12 },
  bar: { flexDirection: 'row', alignItems: 'center', marginLeft: -10 },
  barEnd: { width: 34 },
  left: { flex: 1, textAlign: 'center' },
  side: { alignSelf: 'center', marginBottom: 4 },
  card: { flex: 1, maxHeight: 420, minHeight: 200 },
  cardWide: { maxHeight: 370 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 14 },
  grow: { flex: 1 },
  wide: { flexDirection: 'row', width: '100%', maxWidth: 1240, alignSelf: 'center', paddingHorizontal: 32, gap: 40, paddingTop: 68 },
  wideBox: { flex: 1.1 },
  widePanel: { flex: 1, justifyContent: 'center', paddingBottom: 40 },
});
