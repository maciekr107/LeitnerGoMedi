import { StyleSheet, View } from 'react-native';

import { LEARNED_COLOR, PAINT, useTheme } from '@/constants/theme';
import { num } from '@/lib/text';

/** Pasek pakietu: ile słów w której przegródce. Wejście jak z packStats().boxes. */
export function StackBar({ boxes, height = 12 }: { boxes: number[]; height?: number }) {
  const t = useTheme();
  const size = boxes.reduce((a, b) => a + b, 0);
  const parts = [
    { n: boxes[6], color: LEARNED_COLOR as string },
    ...[5, 4, 3, 2, 1].map((b) => ({ n: boxes[b], color: PAINT[b - 1] as string })),
  ];
  return (
    <View
      accessible
      aria-label={`Nauczone ${num(boxes[6])}, ${[1, 2, 3, 4, 5].map((b) => `przegródka ${b}: ${num(boxes[b])}`).join(', ')}, przed nauką ${num(boxes[0])}`}
      style={[styles.bar, { height, borderRadius: height / 2, backgroundColor: t.line }]}>
      {parts.map(({ n, color }) => n > 0 && <View key={color} style={{ width: `${(n / size) * 100}%`, backgroundColor: color }} />)}
    </View>
  );
}

const styles = StyleSheet.create({ bar: { flexDirection: 'row', overflow: 'hidden' } });
