import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { FONT, RADIUS, useTheme } from '@/constants/theme';

import { Txt } from './ui';

export type FlightPath = {
  id: number;
  text: string;
  stripe: string;
  from: { x: number; y: number; w: number; h: number };
  to: { x: number; y: number; size: number };
  /** W widoku z boku fiszki stoją bokiem do nas, więc karta obraca się w locie. */
  turn: boolean;
};

/** Fiszka leci do swojej przegródki. Pokazuje, dokąd trafiło słowo; nie blokuje następnego. */
export function Flight({ path, onLand }: { path: FlightPath; onLand: (id: number) => void }) {
  const t = useTheme();
  const { from, to, turn, id } = path;
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(
      withTiming(1, { duration: 480, easing: Easing.bezier(0.5, 0, 0.15, 1) }, (finished) => {
        if (finished) scheduleOnRN(onLand, id);
      }),
    );
  }, [p, onLand, id]);

  const dx = to.x - (from.x + from.w / 2);
  const dy = to.y - (from.y + from.h / 2);
  const end = to.size / from.w;
  const style = useAnimatedStyle(() => {
    const q = p.get();
    const arc = Math.sin(Math.PI * q);
    return {
      opacity: q < 0.86 ? 1 : (1 - q) / 0.14,
      transform: [
        { translateX: dx * q },
        { translateY: dy * q - 44 * arc },
        { perspective: 900 },
        { rotateY: turn ? `${80 * q}deg` : '0deg' },
        { rotateZ: `${-5 * arc}deg` },
        { scale: 1 + (end - 1) * q },
      ],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.card,
        {
          left: from.x, top: from.y, width: from.w, height: from.h,
          backgroundColor: t.paper, borderTopColor: path.stripe, boxShadow: `0 14px 30px -8px ${t.shadow}`,
        },
        style,
      ]}>
      <Txt color={t.paperInk} style={styles.text} numberOfLines={1}>
        {path.text}
      </Txt>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute', borderRadius: RADIUS.paper, borderTopWidth: 10, alignItems: 'center', justifyContent: 'center',
  },
  text: { fontFamily: FONT.bold, fontSize: 34, lineHeight: 42 },
});
