import { type PropsWithChildren, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { FONT, RADIUS, useTheme } from '@/constants/theme';

import { Button, Icon, Txt } from './ui';

export function Group({ title, help, children }: PropsWithChildren<{ title: string; help?: string }>) {
  return (
    <View style={styles.group}>
      <Txt kind="heading" role="heading">
        {title}
      </Txt>
      {help && (
        <Txt kind="small" soft style={styles.help}>
          {help}
        </Txt>
      )}
      {children}
    </View>
  );
}

type ChoiceProps<T> = { options: readonly T[]; value: T; label: (x: T) => string; onChange: (x: T) => void };
export function Choice<T extends string | number>({ options, value, label, onChange }: ChoiceProps<T>) {
  const t = useTheme();
  return (
    <View role="radiogroup" style={styles.choice}>
      {options.map((x) => {
        const on = x === value;
        return (
          <Pressable
            key={x}
            role="radio"
            aria-checked={on}
            onPress={() => onChange(x)}
            style={[styles.chip, { backgroundColor: on ? t.accent : t.sheet }]}>
            <Txt kind="strong" color={on ? t.onAccent : t.ink}>
              {label(x)}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

type NumberChoiceProps = {
  options: readonly number[];
  value: number;
  min: number;
  max: number;
  /** Nazwa pola dla czytników ekranu. */
  name: string;
  label: (n: number) => string;
  onChange: (n: number) => void;
};
/** Gotowe liczby i na końcu własna. Wpisana zostaje zapisana po wyjściu z pola. */
export function NumberChoice({ options, value, min, max, name, label, onChange }: NumberChoiceProps) {
  const t = useTheme();
  /** Wpisywany tekst; null, gdy pole jest zamknięte. */
  const [draft, setDraft] = useState<string | null>(null);
  const own = !options.includes(value);

  function save() {
    if (draft) {
      const n = Math.min(max, Math.max(min, Number(draft)));
      if (n !== value) onChange(n);
    }
    setDraft(null);
  }

  return (
    <>
      <Choice<number | 'own'>
        options={[...options, 'own']}
        value={own || draft !== null ? 'own' : value}
        label={(x) => (x !== 'own' ? label(x) : own ? `Inna: ${label(value)}` : 'Inna')}
        onChange={(x) => {
          if (x === 'own') return setDraft(own ? String(value) : '');
          setDraft(null);
          onChange(x);
        }}
      />
      {draft !== null && (
        <View style={styles.own}>
          <TextInput
            aria-label={name}
            autoFocus
            selectTextOnFocus
            keyboardType="number-pad"
            maxLength={3}
            placeholder={`${min}–${max}`}
            placeholderTextColor={t.soft}
            value={draft}
            onChangeText={(v) => setDraft(v.replace(/\D/g, ''))}
            onBlur={save}
            style={[styles.input, { backgroundColor: t.sheet, color: t.ink, borderColor: t.accent }]}
          />
          <Button label="Ustaw" onPress={Keyboard.dismiss} />
        </View>
      )}
    </>
  );
}

/** Szeroka opcja z objaśnieniem, gdy sama etykieta nie wystarczy. */
export function Option({ label, help, on, onPress }: { label: string; help: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      role="radio"
      aria-checked={on}
      onPress={onPress}
      style={[styles.option, { backgroundColor: t.sheet, borderColor: on ? t.accent : 'transparent' }]}>
      <View style={styles.flex}>
        <Txt kind="strong">{label}</Txt>
        <Txt kind="small" soft>
          {help}
        </Txt>
      </View>
      {on && <Icon name="check" color={t.accent} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  group: { gap: 10, marginTop: 18, maxWidth: 560 },
  help: { marginTop: -4 },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: RADIUS.control, borderWidth: 2,
    paddingHorizontal: 16, paddingVertical: 12,
  },
  choice: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  own: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { width: 120, height: 54, borderRadius: RADIUS.control, borderWidth: 2, paddingHorizontal: 14, fontFamily: FONT.semibold, fontSize: 18 },
  chip: { minWidth: 52, minHeight: 48, paddingHorizontal: 15, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
});
