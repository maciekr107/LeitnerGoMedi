import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PackTile } from '@/components/pack-tile';
import { TabPage } from '@/components/page';
import { Txt } from '@/components/ui';
import { missingToPass, packCount, packStats, TRIAL_SIZE } from '@/lib/leitner';
import { useApp } from '@/store/app-store';

const GAP = 18;

export default function Packs() {
  const { state, words } = useApp();
  const [width, setWidth] = useState(0);
  const columns = width < 520 ? 3 : width < 760 ? 4 : 5;
  const tile = Math.floor((width - GAP * (columns - 1)) / columns);
  return (
    <TabPage title="Pakiety">
      <Txt soft style={styles.lead}>
        Od podstawowych słów o zdrowiu do języka, którym mówią lekarze. Najlepiej iść po kolei: następny pakiet otworzy się, gdy{' '}
        {state.settings.passPercent}% słów z poprzedniego dojdzie do przegródki 5. Jeśli znasz już te słowa, stuknij dalszy pakiet
        i przeskocz do niego testem z {TRIAL_SIZE} słów. Pełniejsza terminologia czeka w karcie Ekspert.
      </Txt>
      <View style={styles.grid} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 &&
          Array.from({ length: packCount(words) }, (_, i) => {
            const pack = i + 1;
            const stats = packStats(words, state.cards, pack);
            const done = missingToPass(stats, state.settings.passPercent) === 0;
            return (
              <PackTile
                key={pack}
                pack={pack}
                stats={stats}
                state={pack > state.unlocked ? 'locked' : done ? 'done' : state.skipped.includes(pack) ? 'skipped' : 'open'}
                width={tile}
              />
            );
          })}
      </View>
    </TabPage>
  );
}

const styles = StyleSheet.create({
  lead: { maxWidth: 560 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: 24, marginTop: 6 },
});
