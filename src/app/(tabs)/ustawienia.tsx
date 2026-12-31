import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { Choice, Group, NumberChoice, Option } from '@/components/form';
import { useNotice } from '@/components/notice';
import { TabPage } from '@/components/page';
import { PlanFields } from '@/components/plan-fields';
import { Button, Txt } from '@/components/ui';
import { RADIUS, useTheme } from '@/constants/theme';
import { parseBackup, serialize } from '@/lib/backup';
import { pickBackup, saveBackup } from '@/lib/backup-file';
import type { Accent, Mode, State } from '@/lib/leitner';
import { askToRemind } from '@/lib/notify';
import { supabase } from '@/lib/supabase';
import { cardsN } from '@/lib/text';
import { useAccount } from '@/store/account';
import { useApp } from '@/store/app-store';

const MODES: { value: Mode; label: string; help: string }[] = [
  { value: 'pl-en', label: 'Piszę po angielsku', help: 'Widzisz polskie znaczenie.' },
  { value: 'listen', label: 'Piszę ze słuchu', help: 'Słyszysz słowo i je zapisujesz.' },
  { value: 'en-pl', label: 'Piszę po polsku', help: 'Widzisz i słyszysz angielskie słowo.' },
];

export default function SettingsScreen() {
  const { state, changeSettings, changeMinutes, restore } = useApp();
  const { user } = useAccount();
  const t = useTheme();
  const notice = useNotice();
  const [pending, setPending] = useState<State | null>(null);
  const s = state.settings;

  async function remind(reminders: number) {
    if (reminders > 0 && !(await askToRemind().catch(() => false))) {
      notice('Powiadomienia są wyłączone. Włączysz je w ustawieniach telefonu.');
    }
    changeSettings({ reminders });
  }
  async function save() {
    try {
      await saveBackup(`leitnergomedi-${new Date().toLocaleDateString('sv')}.json`, serialize(state));
    } catch {
      notice('Nie udało się zapisać kopii. Spróbuj jeszcze raz.');
    }
  }
  async function pick() {
    try {
      const text = await pickBackup();
      if (text !== null) setPending(parseBackup(text));
    } catch (e) {
      notice(e instanceof Error ? e.message : 'Nie udało się wczytać pliku.');
    }
  }

  return (
    <TabPage title="Ustawienia">
      {supabase && (
        <Group
          title="Konto"
          help={
            user
              ? `Postęp zapisuje się na koncie ${user.email}.`
              : 'Nieobowiązkowe. Z kontem postęp wróci po zmianie telefonu.'
          }>
          <View style={styles.row}>
            <Button kind="plain" label={user ? 'Zarządzaj kontem' : 'Zaloguj się'} onPress={() => router.push('/konto')} />
          </View>
        </Group>
      )}

      <Group title="Sposób odpowiadania">
        {MODES.map((m) => (
          <Option key={m.value} label={m.label} help={m.help} on={s.mode === m.value} onPress={() => changeSettings({ mode: m.value })} />
        ))}
      </Group>

      <PlanFields minutes={s.minutes} reminders={s.reminders} onMinutes={changeMinutes} onReminders={remind} />

      <Group
        title="Nowe słowa dziennie"
        help={
          s.minutes
            ? 'Najwyżej tyle nowych fiszek wpada codziennie do przegródki 1, o ile zmieszczą się w wybranym czasie. Zero oznacza same powtórki.'
            : 'Tyle nowych fiszek wpada codziennie do przegródki 1. Zero oznacza same powtórki.'
        }>
        <NumberChoice
          options={[0, 5, 10, 15, 20, 30, 50, 100]}
          value={s.newPerDay}
          min={0}
          max={500}
          name="Nowe słowa dziennie"
          label={String}
          onChange={(newPerDay) => changeSettings({ newPerDay })}
        />
      </Group>

      <Group title="Kiedy pakiet jest zaliczony" help="Tyle słów z pakietu musi dojść do przegródki 5, żeby otworzył się następny.">
        <Choice options={[70, 80, 90, 95, 100]} value={s.passPercent} label={(n) => `${n}%`} onChange={(passPercent) => changeSettings({ passPercent })} />
      </Group>

      <Group title="Wymowa">
        <Choice<Accent>
          options={['en-GB', 'en-US']}
          value={s.accent}
          label={(a) => (a === 'en-GB' ? 'brytyjska' : 'amerykańska')}
          onChange={(accent) => changeSettings({ accent })}
        />
        <View style={styles.switch}>
          <Txt style={styles.flex} nativeID="autoplay">
            Czytaj słowo po odpowiedzi
          </Txt>
          <Switch
            aria-labelledby="autoplay"
            value={s.autoplay}
            onValueChange={(autoplay) => changeSettings({ autoplay })}
            trackColor={{ true: t.accent, false: t.line }}
          />
        </View>
      </Group>

      <Group title="Kopia postępu" help={user ? 'Dodatkowa kopia w pliku, poza kontem.' : 'Postęp zapisuje się sam na tym urządzeniu. Kopia w pliku przyda się przy zmianie telefonu.'}>
        {pending ? (
          <View style={[styles.confirm, { backgroundColor: t.sheet }]}>
            <Txt>
              W tej kopii {cardsN(Object.keys(pending.cards).length)}. Zastąpi obecny postęp na tym urządzeniu ({cardsN(Object.keys(state.cards).length)}).
            </Txt>
            <View style={styles.row}>
              <Button
                label="Zastąp postęp"
                onPress={() => {
                  restore((s) => ({ ...pending, link: s.link }));
                  setPending(null);
                  notice('Kopia wczytana.');
                }}
              />
              <Button kind="plain" label="Anuluj" onPress={() => setPending(null)} />
            </View>
          </View>
        ) : (
          <View style={styles.row}>
            <Button label="Zrób kopię" onPress={save} />
            <Button kind="plain" label="Wczytaj kopię" onPress={pick} />
          </View>
        )}
      </Group>

      <Group title="Skąd są słowa">
        <Txt soft>
          Tematy: MedlinePlus. Terminologia ekspercka i angielskie objaśnienia: MeSH. Obie bazy prowadzi amerykańska National
          Library of Medicine, która nie sprawdzała tej aplikacji. Polskie nazwy na poziomie eksperckim: Wikidata. Pakiety 1–5
          przetłumaczono osobno. Zapis fonetyczny: ipa-dict. Baza słów jest na licencji CC BY-SA 4.0.
        </Txt>
        <Txt soft>Aplikacja uczy języka i nie zastępuje porady lekarskiej.</Txt>
        <Txt kind="small" soft>
          W tłumaczeniach zdarzają się błędy. Każde poprawisz po stuknięciu słowa na liście.
        </Txt>
      </Group>
    </TabPage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  switch: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  confirm: { borderRadius: RADIUS.control, padding: 16, gap: 14 },
});
