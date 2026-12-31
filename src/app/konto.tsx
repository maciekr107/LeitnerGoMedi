import type { AuthError } from '@supabase/supabase-js';
import { Redirect } from 'expo-router';
import { type ComponentProps, useEffect, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useNotice } from '@/components/notice';
import { goBack, PAGE_WIDTH, PageHeader } from '@/components/page';
import { Button, Txt } from '@/components/ui';
import { FONT, RADIUS, useTheme } from '@/constants/theme';
import { googleEnabled, signInWithGoogle, supabase } from '@/lib/supabase';
import { useAccount } from '@/store/account';
import { useApp } from '@/store/app-store';

/** Supabase wysyła następny kod na ten sam adres najwcześniej po minucie. */
const RESEND = 60;

function explain(e: unknown): string {
  const { code, name, message } = e as AuthError;
  if (name === 'AuthRetryableFetchError') return 'Brak połączenia z serwerem. Sprawdź internet i spróbuj jeszcze raz.';
  switch (code) {
    case 'otp_expired':
      return 'Ten kod jest zły albo już wygasł. Sprawdź cyfry lub wyślij nowy.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Za dużo prób. Odczekaj kilka minut i spróbuj jeszcze raz.';
    case 'email_address_invalid':
    case 'validation_failed':
      return 'Ten adres wygląda na błędny. Sprawdź go.';
    case 'email_address_not_authorized':
      return 'Na ten adres nie da się jeszcze wysłać maila. Serwer poczty aplikacji nie jest ustawiony.';
    default:
      return message || 'Nie udało się zalogować. Spróbuj jeszcze raz.';
  }
}

export default function AccountScreen() {
  const { user } = useAccount();
  if (!supabase) return <Redirect href="/ustawienia" />;
  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <PageHeader title="Konto" />
          {user ? <SignedIn /> : <SignIn />}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function SignedIn() {
  const { user, status, sync, signOut } = useAccount();
  const { state } = useApp();
  const t = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const text =
    status === 'failed'
      ? 'Ostatni zapis na koncie się nie udał. Postęp jest bezpieczny na tym urządzeniu.'
      : status === 'saving' || state.link?.dirty
        ? 'Nowe odpowiedzi trafią na konto w ciągu minuty.'
        : 'Cały postęp jest zapisany na koncie.';
  return (
    <View style={styles.form}>
      <Txt kind="strong">{user!.email}</Txt>
      <Txt soft role="status">
        {text}
      </Txt>
      {error && <Txt color={t.bad} role="alert">{error}</Txt>}
      <View style={styles.row}>
        <Button label="Zapisz teraz" onPress={sync} disabled={status === 'saving' || busy} />
        <Button
          kind="plain"
          label="Wyloguj"
          disabled={busy}
          onPress={async () => {
            setBusy(true);
            setError(null);
            await signOut().then(goBack, (e) => setError(explain(e)));
            setBusy(false);
          }}
        />
      </View>
      <Txt kind="small" soft>
        Po wylogowaniu postęp zniknie z tego urządzenia, ale zostanie na koncie i wróci po zalogowaniu.
      </Txt>
    </View>
  );
}

function SignIn() {
  const link = useApp().state.link;
  const notice = useNotice();
  const t = useTheme();
  const [google, setGoogle] = useState(false);
  const [email, setEmail] = useState(link?.email ?? '');
  const [code, setCode] = useState('');
  /** Adres, na który poszedł kod; null przed wysłaniem. */
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    googleEnabled().then(setGoogle, () => {});
  }, []);
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function run(job: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    await job().catch((e) => setError(explain(e)));
    setBusy(false);
  }
  function done() {
    notice('Zalogowano. Postęp zapisuje się teraz na koncie.');
    goBack();
  }
  const send = () =>
    run(async () => {
      const address = email.trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(address)) return setError('Wpisz cały adres, na przykład ania@poczta.pl.');
      const { error: failed } = await supabase!.auth.signInWithOtp({ email: address });
      if (failed) throw failed;
      setSentTo(address);
      setCode('');
      setWait(RESEND);
    });
  const confirm = () =>
    run(async () => {
      const { error: failed } = await supabase!.auth.verifyOtp({ email: sentTo!, token: code, type: 'email' });
      if (failed) throw failed;
      done();
    });

  return (
    <View style={styles.form}>
      <Txt soft>
        {link
          ? `Na tym urządzeniu jest postęp konta ${link.email}. Zaloguj się jeszcze raz, żeby dalej zapisywał się na koncie.`
          : 'Uczyć się możesz bez konta. Z kontem postęp zapisuje się w sieci i wraca po zalogowaniu na innym telefonie.'}
      </Txt>
      {sentTo === null ? (
        <>
          {google && (
            <Button
              label="Zaloguj przez Google"
              disabled={busy}
              onPress={() => run(async () => { if (await signInWithGoogle()) done(); })}
            />
          )}
          <Field
            label="Adres e-mail"
            value={email}
            onChangeText={setEmail}
            onSubmitEditing={send}
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
            maxLength={254}
          />
          <Button kind={google ? 'plain' : 'main'} label="Wyślij hasło na maila" onPress={send} disabled={busy} />
          <Txt kind="small" soft>
            Dostaniesz jednorazowe hasło z cyfr. Nie musisz niczego wymyślać ani pamiętać.
          </Txt>
        </>
      ) : (
        <>
          <Txt>Wpisz hasło z maila wysłanego na {sentTo}. Jeśli go nie widzisz, zajrzyj do spamu.</Txt>
          <Field
            label="Hasło z maila"
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, ''))}
            onSubmitEditing={confirm}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            autoFocus
            maxLength={10}
          />
          <Button label="Zaloguj" onPress={confirm} disabled={busy || code.length < 6} />
          <View style={styles.row}>
            <Button kind="plain" label={wait ? `Wyślij nowe za ${wait} s` : 'Wyślij nowe'} onPress={send} disabled={busy || wait > 0} />
            <Button kind="plain" label="Zmień adres" onPress={() => { setSentTo(null); setError(null); }} disabled={busy} />
          </View>
        </>
      )}
      {error && <Txt color={t.bad} role="alert">{error}</Txt>}
    </View>
  );
}

function Field({ label, ...input }: { label: string } & ComponentProps<typeof TextInput>) {
  const t = useTheme();
  return (
    <View style={styles.field}>
      <Txt kind="small" soft>
        {label}
      </Txt>
      <TextInput
        {...input}
        aria-label={label}
        autoCapitalize="none"
        autoCorrect={false}
        style={[styles.input, { backgroundColor: t.sheet, color: t.ink }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: PAGE_WIDTH, alignSelf: 'center', paddingHorizontal: 22, paddingBottom: 40 },
  form: { gap: 14, maxWidth: 460 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  field: { gap: 6 },
  input: { height: 54, borderRadius: RADIUS.control, paddingHorizontal: 16, fontFamily: FONT.regular, fontSize: 18 },
});
