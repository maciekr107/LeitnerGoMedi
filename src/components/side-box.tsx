import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { BOX_IMAGES } from '@/constants/box-images';
import { FONT, useTheme } from '@/constants/theme';
import { G, SIDE, sideStack, Z } from '@/lib/box';
import { cardsN, num } from '@/lib/text';

import { BoxBadge } from './ui';

/** Punkty ekranu na jednostkę rysunku, gdy pudełko ma daną szerokość. */
const unit = (width: number) => width / G.L;
/** Najwyższy punkt rysunku (tylne rogi przegródek); wyżej kadr jest pusty. */
const TOP = 546;
export const sideHeight = (width: number) => (TOP - SIDE.y) * unit(width);

/** Środek przegródki względem lewego górnego rogu widoku. */
export function sideSlot(k: number, width: number) {
  const u = unit(width);
  return { x: ((Z[k] + Z[k + 1]) / 2) * u, y: (TOP - 420) * u, size: (Z[k + 1] - Z[k]) * u };
}

type Props = { width: number; counts: number[]; active?: number };

/** To samo pudełko z boku: mieści się nad fiszką, gdy na ekranie jest klawiatura. */
export function SideBox({ width, counts, active }: Props) {
  const t = useTheme();
  const images = BOX_IMAGES[t.scheme];
  const u = unit(width);
  const frame = { position: 'absolute' as const, width: SIDE.w * u, height: SIDE.h * u };

  return (
    <View
      accessible
      aria-label={`Pudełko. ${[1, 2, 3, 4, 5].map((b) => `Przegródka ${b}: ${cardsN(counts[b])}`).join(', ')}`}
      style={{ width, height: sideHeight(width) }}>
      <View style={[styles.stage, { left: SIDE.x * u, width: SIDE.w * u, height: SIDE.h * u }]}>
        <Image source={images.side} style={frame} contentFit="fill" />
        {[0, 1, 2, 3, 4].map((k) => {
          const s = sideStack(k, counts[k + 1]);
          if (!s.w) return null;
          const left = (s.x - SIDE.x) * u;
          return (
            <View key={k} style={[styles.clip, { left, width: s.w * u }]}>
              <Image source={images.sideCards} style={[frame, { left: -left }]} contentFit="fill" />
            </View>
          );
        })}
      </View>
      {[0, 1, 2, 3, 4].map((k) => (
        <View
          key={k}
          pointerEvents="none"
          style={[styles.label, { left: Z[k] * u, width: (Z[k + 1] - Z[k]) * u, height: G.HB * u, bottom: -SIDE.y * u }]}>
          <BoxBadge box={k + 1} size={Math.min(24, 112 * u)} ring={active === k + 1 ? '#0F2A3F' : undefined} />
          <Text allowFontScaling={false} style={[styles.count, { fontSize: Math.min(18, 86 * u) }]}>
            {num(counts[k + 1])}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { position: 'absolute', bottom: 0 },
  clip: { position: 'absolute', top: 0, bottom: 0, overflow: 'hidden' },
  label: {
    position: 'absolute', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  count: { fontFamily: FONT.bold, color: '#0F2A3F' },
});
