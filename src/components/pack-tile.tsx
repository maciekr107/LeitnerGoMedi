import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BOX_IMAGES } from '@/constants/box-images';
import { FONT, useTheme } from '@/constants/theme';
import { isExpert, type PackStats } from '@/lib/leitner';
import { wordsN } from '@/lib/text';
import { PACKS } from '@/lib/words';

import { StackBar } from './stack-bar';
import { Icon, Txt } from './ui';

/** Kadr grafiki „paczka”: x, y (w górę), szerokość, wysokość. */
const FRAME = { x: -590, y: -90, w: 1180, h: 1010 };

type Props = { pack: number; stats: PackStats; state: 'open' | 'done' | 'locked' | 'skipped' | 'off'; width: number };

/** Jeden pakiet jako pudełko: otwarte pokazuje fiszki, zamknięte ma wieko. */
export function PackTile({ pack, stats, state, width }: Props) {
  const t = useTheme();
  const images = BOX_IMAGES[t.scheme];
  const u = width / FRAME.w;
  const title = PACKS.get(pack)?.title ?? '';
  const closed = state === 'locked' || state === 'off';
  const status = { locked: 'zamknięty', done: 'zaliczony', skipped: 'pominięty', open: 'w nauce', off: 'poza nauką' }[state];
  return (
    <Link href={`/pakiet/${pack}`} asChild>
      <Pressable aria-label={`${title}, ${wordsN(stats.size)}, ${status}`} style={{ width }}>
        <View style={{ width, height: FRAME.h * u }}>
          <Image source={closed ? images.packClosed : images.packOpen} style={StyleSheet.absoluteFill} contentFit="fill" />
          <View
            style={[
              styles.label,
              { left: (-300 - FRAME.x) * u, bottom: (30 - FRAME.y) * u, width: 600 * u, height: 184 * u },
            ]}>
            <Text allowFontScaling={false} style={[styles.number, { fontSize: 158 * u, lineHeight: 180 * u }]}>
              {isExpert(pack) ? pack % 100 : pack}
            </Text>
          </View>
        </View>
        <View style={styles.caption}>
          <Txt kind="small" color={state === 'locked' ? t.soft : t.ink} style={styles.title}>
            {isExpert(pack) ? wordsN(stats.size) : title}
          </Txt>
          {state === 'done' && <Icon name="check" size={16} color={t.good} />}
          {state === 'skipped' && <Icon name="skip" size={16} color={t.soft} />}
        </View>
        {(!closed || stats.boxes[0] < stats.size) && <StackBar boxes={stats.boxes} height={7} />}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  label: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  number: { fontFamily: FONT.bold, color: '#0F2A3F' },
  caption: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5, marginBottom: 6 },
  title: { flexShrink: 1, fontFamily: FONT.medium, textAlign: 'center' },
});
