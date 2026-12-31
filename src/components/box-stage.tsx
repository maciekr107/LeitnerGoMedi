import { type ComponentProps, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { FRONT } from '@/lib/box';

import { fitBox, LeitnerBox } from './leitner-box';

type Props = Omit<ComponentProps<typeof LeitnerBox>, 'width'> & {
  /** Dokąd leci fiszka: położenie pudełka w tym widoku i jego szerokość. */
  onPlace?: (box: { x: number; y: number; width: number }) => void;
};

/** Wypełnia wolne miejsce i stawia w nim największe pudełko, jakie się zmieści. */
export function BoxStage({ onPlace, ...box }: Props) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const width = fitBox(size.w, size.h);
  const at = placeBox(size, width);
  return (
    <View
      style={styles.stage}
      onLayout={(e) => {
        const next = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height };
        const w = fitBox(next.w, next.h);
        setSize(next);
        onPlace?.({ ...placeBox(next, w), width: w });
      }}>
      {width > 0 && (
        <View style={[styles.box, { left: at.x, top: at.y }]}>
          <LeitnerBox {...box} width={width} />
        </View>
      )}
    </View>
  );
}

/** Środek w poziomie; w pionie 70 jednostek pod pudełkiem zostaje na cień. */
function placeBox(size: { w: number; h: number }, width: number) {
  const u = width / 1000;
  const free = Math.max(0, size.h - 1410 * u) / 2;
  return { x: (size.w - FRONT.w * u) / 2, y: size.h - free - (FRONT.h - 70) * u };
}

const styles = StyleSheet.create({ stage: { flex: 1, alignSelf: 'stretch' }, box: { position: 'absolute' } });
