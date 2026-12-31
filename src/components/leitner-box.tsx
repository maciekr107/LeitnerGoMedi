import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BOX_IMAGES } from '@/constants/box-images';
import { FONT, useTheme } from '@/constants/theme';
import { bandRect, FRONT, LABEL, level, type Rect, scale, tabRect, Z } from '@/lib/box';
import { cardsN, EVERY, num } from '@/lib/text';

const BOXES = [4, 3, 2, 1, 0]; // rysujemy od najdalszej, żeby bliższe ją zasłaniały

/** Zamienia prostokąt z rysunku na położenie w widoku; u = punkty ekranu na jednostkę. */
const place = (r: Rect, u: number) => ({
  position: 'absolute' as const,
  left: (r.x - FRONT.x) * u,
  top: (FRONT.y + FRONT.h - r.y - r.h) * u,
  width: r.w * u,
  height: r.h * u,
});

/** Największe pudełko, które mieści się w danym miejscu. Rysunek ma 1410 jednostek wysokości. */
export const fitBox = (width: number, height: number) =>
  Math.max(0, Math.min(width - 32, (height / 1410) * 1000, 620));

/** Środek przegródki względem lewego górnego rogu widoku pudełka. */
export function boxSlot(k: number, width: number) {
  const r = place(bandRect(k), width / 1000);
  return { x: r.left + r.width / 2, y: r.top + r.height * 0.55, size: r.width };
}

type Props = {
  /** Szerokość przedniej ścianki w punktach; cały widok jest trochę szerszy przez cień. */
  width: number;
  /** Liczby fiszek, indeks = numer przegródki. */
  counts: number[];
  due: number[];
  label: { title: string; value: string; progress: number };
  onBox?: (box: number) => void;
  onLabel?: () => void;
};

/** Pudełko widziane od przodu i z góry, tak jak stoi na stole. */
export function LeitnerBox({ width, counts, due, label, onBox, onLabel }: Props) {
  const t = useTheme();
  const images = BOX_IMAGES[t.scheme];
  const u = width / 1000;
  const f = Math.min(1.7, Math.max(0.88, u / 0.346));

  return (
    <View style={{ width: FRONT.w * u, height: FRONT.h * u }}>
      <Image source={images.front} style={StyleSheet.absoluteFill} contentFit="fill" />
      {BOXES.map((k) => {
        const n = level(counts[k + 1]);
        if (!n) return null;
        return <Image key={k} source={images.bands[k][n]} style={place(bandRect(k), u)} contentFit="fill" />;
      })}
      {BOXES.map((k) => {
        const box = k + 1;
        const s = scale(Z[box]);
        const small = Math.max(12, 14.5 * s * f);
        const big = Math.max(14.5, 18.5 * s * f);
        const dot = Math.max(20, 25 * s * f);
        const tab = place(tabRect(k), u);
        return (
          <View key={k} style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <Pressable
              role="button"
              disabled={!onBox}
              onPress={() => onBox?.(box)}
              aria-label={`Przegródka ${box}, ${EVERY[box]}: ${cardsN(counts[box])}, na dziś ${num(due[box])}`}
              style={place(bandRect(k), u)}
            />
            <View style={[tab, styles.tab, { paddingLeft: tab.width * 0.065, paddingRight: tab.width * 0.09 }]} pointerEvents="none">
              <Text allowFontScaling={false} style={[styles.number, { fontSize: big }]}>
                {box}
              </Text>
              <Text allowFontScaling={false} numberOfLines={1} style={[styles.every, { fontSize: small }]}>
                {EVERY[box]}
              </Text>
              <Text allowFontScaling={false} style={[styles.number, { fontSize: big }]}>
                {num(counts[box])}
              </Text>
            </View>
            {due[box] > 0 && (
              <View
                pointerEvents="none"
                style={[
                  styles.dot,
                  {
                    left: tab.left + tab.width - dot * 0.42,
                    top: tab.top - dot * 0.36,
                    minWidth: dot,
                    height: dot,
                    borderRadius: dot,
                    paddingHorizontal: dot * 0.24,
                  },
                ]}>
                <Text allowFontScaling={false} style={[styles.dotText, { fontSize: dot * 0.58, lineHeight: dot * 0.78 }]}>
                  {num(due[box])}
                </Text>
              </View>
            )}
          </View>
        );
      })}
      <Pressable
        role="button"
        disabled={!onLabel}
        onPress={onLabel}
        aria-label={`${label.title}: ${label.value}`}
        style={[place(LABEL, u), styles.label, { paddingHorizontal: 11 * f, gap: 4 * f }]}>
        <View style={styles.labelRow}>
          <Text allowFontScaling={false} style={[styles.number, { fontSize: 16 * f, lineHeight: 19 * f }]}>
            {label.title}
          </Text>
          <Text allowFontScaling={false} style={[styles.every, styles.labelValue, { fontSize: 13 * f }]}>
            {label.value}
          </Text>
        </View>
        <View style={[styles.track, { height: 4.5 * f, borderRadius: 3 * f }]}>
          <View style={[styles.fill, { width: `${label.progress * 100}%`, borderRadius: 3 * f }]} />
        </View>
      </Pressable>
    </View>
  );
}

// Napisy leżą na przedmiotach (papier, lakier), więc ich kolory nie zależą od motywu ekranu.
const INK = '#0F2A3F';
const styles = StyleSheet.create({
  tab: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  number: { fontFamily: FONT.bold, color: INK },
  every: { fontFamily: FONT.medium, color: INK, flex: 1 },
  dot: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0A5AA8',
    boxShadow: '0 1px 3px rgba(12, 44, 70, 0.45)',
  },
  dotText: { fontFamily: FONT.bold, color: '#FFFFFF' },
  label: { justifyContent: 'center' },
  labelRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  labelValue: { textAlign: 'right', color: '#3D5669' },
  track: { backgroundColor: '#D5E3EC', overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: '#0A5AA8' },
});
