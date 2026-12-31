import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Group, Option } from '@/components/form';
import { useNotice } from '@/components/notice';
import { PlanFields } from '@/components/plan-fields';
import { Button, Txt } from '@/components/ui';
import { isNewcomer } from '@/lib/leitner';
import { askToRemind, CAN_REMIND } from '@/lib/notify';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/store/app-store';

/** Pierwsze uruchomienie: ile czasu, ile przypomnień i od którego pakietu. */
export default function Start() {
  const { state, changeMinutes, changeSettings } = useApp();
  const notice = useNotice();
  const [minutes, setMinutes] = useState(10);
  const [reminders, setReminders] = useState(CAN_REMIND ? 3 : 0);
  const [ahead, setAhead] = useState(false);
  const [busy, setBusy] = useState(false);

  async function begin() {
    setBusy(true);
    if (reminders > 0 && !(await askToRemind().catch(() => false))) {
      notice('Powiadomienia są wyłączone. Włączysz je w ustawieniach telefonu.');
    }
    changeSettings({ reminders });
    changeMinutes(minutes);
    router.replace(ahead ? '/pakiety' : '/');
  }

  // Także po zalogowaniu na konto, na którym jest już postęp.
  if (!busy && !isNewcomer(state)) return <Redirect href="/" />;
  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content}>
          <Txt kind="title" role="heading">
            Zanim zaczniesz
          </Txt>
          <PlanFields minutes={minutes} reminders={reminders} onMinutes={setMinutes} onReminders={setReminders} />
          <Group title="Od czego zaczynasz?">
            <Option
              label="Od podstawowych słów"
              help="Polecane. Pakiety otwierają się po kolei."
              on={!ahead}
              onPress={() => setAhead(false)}
            />
            <Option
              label="Od dalszego pakietu"
              help="Gdy znasz już podstawy. Wybierzesz pakiet i odpowiesz na 5 pytań."
              on={ahead}
              onPress={() => setAhead(true)}
            />
          </Group>
          <View style={styles.actions}>
            <Button label="Zaczynam" onPress={begin} disabled={busy} style={styles.grow} />
            {supabase && <Button kind="plain" label="Mam już konto" onPress={() => router.push('/konto')} style={styles.grow} />}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 604, alignSelf: 'center', padding: 22, paddingBottom: 40, gap: 10, flexGrow: 1, justifyContent: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 26 },
  grow: { flexGrow: 1 },
});
