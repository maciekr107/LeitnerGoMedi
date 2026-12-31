import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { type PropsWithChildren, useState } from 'react';
import {
  Pressable, type PressableProps, type StyleProp, StyleSheet, Text, type TextProps, View, type ViewStyle,
} from 'react-native';
import Animated from 'react-native-reanimated';

import { FONT, PAINT, RADIUS, useTheme } from '@/constants/theme';

// --- tekst ---

const TEXT = StyleSheet.create({
  title: { fontFamily: FONT.bold, fontSize: 32, lineHeight: 36, letterSpacing: -0.5 },
  heading: { fontFamily: FONT.bold, fontSize: 21, lineHeight: 26, letterSpacing: -0.2 },
  strong: { fontFamily: FONT.semibold, fontSize: 17, lineHeight: 23 },
  body: { fontFamily: FONT.regular, fontSize: 17, lineHeight: 24 },
  small: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 20 },
  // Zapis fonetyczny bierze krój systemowy, bo Gabarito nie ma znaków IPA.
  ipa: { fontSize: 16, lineHeight: 22 },
});
export type TextKind = keyof typeof TEXT;

type TxtProps = TextProps & {
  kind?: TextKind;
  color?: string;
  soft?: boolean;
  /** Język tekstu: czytniki ekranu przeczytają angielskie słowo po angielsku. */
  lang?: 'en' | 'pl';
};
export function Txt({ kind = 'body', color, soft, lang, style, ...rest }: TxtProps) {
  const t = useTheme();
  const language = lang ? { lang, accessibilityLanguage: lang } : null;
  return <Text {...rest} {...language} style={[TEXT[kind], { color: color ?? (soft ? t.soft : t.ink) }, style]} />;
}

// --- ikony: SF Symbols na iOS, Material Symbols na Androidzie i w przeglądarce ---

const icon = (ios: string, material: string) =>
  ({ ios, android: material, web: material }) as SymbolViewProps['name'];
const ICONS = {
  back: icon('chevron.left', 'arrow_back'),
  box: icon('tray.full.fill', 'inbox'),
  check: icon('checkmark', 'check'),
  close: icon('xmark', 'close'),
  edit: icon('pencil', 'edit'),
  expert: icon('graduationcap.fill', 'school'),
  flame: icon('flame.fill', 'local_fire_department'),
  help: icon('questionmark.circle', 'help'),
  lock: icon('lock.fill', 'lock'),
  move: icon('arrow.right', 'arrow_forward'),
  packs: icon('square.grid.2x2.fill', 'grid_view'),
  search: icon('magnifyingglass', 'search'),
  settings: icon('gearshape.fill', 'settings'),
  skip: icon('forward.end.fill', 'skip_next'),
  slow: icon('tortoise.fill', 'slow_motion_video'),
  sound: icon('speaker.wave.2.fill', 'volume_up'),
  stats: icon('chart.bar.fill', 'bar_chart'),
};
export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) {
  const t = useTheme();
  return <SymbolView name={ICONS[name]} size={size} tintColor={color ?? t.ink} style={{ width: size, height: size }} />;
}

// --- przyciski ---

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Reaguje już na dotknięcie, nie dopiero na puszczenie. */
export function Press({ style, onPressIn, onPressOut, ...rest }: PressableProps & { style?: StyleProp<ViewStyle> }) {
  const [down, setDown] = useState(false);
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        setDown(true);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setDown(false);
        onPressOut?.(e);
      }}
      style={[
        style,
        {
          transform: [{ scale: down ? 0.97 : 1 }],
          transitionProperty: 'transform',
          transitionDuration: 130,
          transitionTimingFunction: 'ease-out',
        },
      ]}
    />
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  kind?: 'main' | 'plain';
  icon?: IconName;
  disabled?: boolean;
  /** Na papierze fiszki, który jest jasny także w ciemnym motywie. */
  onPaper?: boolean;
  style?: StyleProp<ViewStyle>;
};
export function Button({ label, onPress, kind = 'main', icon: name, disabled, onPaper, style }: ButtonProps) {
  const t = useTheme();
  const main = kind === 'main';
  const color = main ? t.onAccent : onPaper ? t.paperInk : t.ink;
  return (
    <Press
      role="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        { backgroundColor: main ? t.accent : onPaper ? t.rule : t.sheet, opacity: disabled ? 0.5 : 1 },
        style,
      ]}>
      {name && <Icon name={name} size={20} color={color} />}
      <Txt kind="strong" color={color} numberOfLines={1}>
        {label}
      </Txt>
    </Press>
  );
}

type IconButtonProps = { icon: IconName; label: string; onPress: () => void; color?: string; background?: string };
export function IconButton({ icon: name, label, onPress, color, background }: IconButtonProps) {
  return (
    <Press
      role="button"
      aria-label={label}
      onPress={onPress}
      hitSlop={4}
      style={[styles.iconButton, background ? { backgroundColor: background } : null]}>
      <Icon name={name} color={color} />
    </Press>
  );
}

// --- drobne ---

/** Numer przegródki na jej kolorze. Kolory są jasne, więc cyfra jest zawsze ciemna. */
export function BoxBadge({ box, size = 24, ring }: { box: number; size?: number; ring?: string }) {
  return (
    <View
      style={[
        styles.badge,
        { width: size, height: size, backgroundColor: PAINT[box - 1] },
        ring ? { outlineWidth: 2, outlineOffset: 1.5, outlineColor: ring, outlineStyle: 'solid' } : null,
      ]}>
      <Text allowFontScaling={false} style={[styles.badgeText, { fontSize: size * 0.62, lineHeight: size * 0.8 }]}>
        {box}
      </Text>
    </View>
  );
}

/** Kartka: fiszka na ekranie nauki i etykiety. */
export function Paper({ children, stripe, style }: PropsWithChildren<{ stripe?: string; style?: StyleProp<ViewStyle> }>) {
  const t = useTheme();
  return (
    <View
      style={[
        styles.paper,
        { backgroundColor: t.paper, boxShadow: `0 1px 2px ${t.shadow}, 0 18px 32px -14px ${t.shadow}` },
        style,
      ]}>
      {stripe && <View style={[styles.stripe, { backgroundColor: stripe }]} />}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 54,
    borderRadius: RADIUS.control,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  iconButton: { width: 44, height: 44, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
  badge: { borderRadius: RADIUS.chip, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: FONT.bold, color: '#0F2A3F', textAlign: 'center' },
  paper: { borderRadius: RADIUS.paper },
  stripe: { height: 10, borderTopLeftRadius: RADIUS.paper, borderTopRightRadius: RADIUS.paper },
});
