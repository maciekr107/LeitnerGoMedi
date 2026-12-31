import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PackTile } from '@/components/pack-tile';
import { TabPage } from '@/components/page';
import { Txt } from '@/components/ui';
import { missingToPass, packStats, packWords } from '@/lib/leitner';
import { wordsN } from '@/lib/text';
import { FIELDS } from '@/lib/words';
import { useApp } from '@/store/app-store';

const GAP = 18;

/** Poziom ekspercki: pełniejsza terminologia według dziedzin, w dowolnej kolejności. */
export default function Expert() {
  const { state, words } = useApp();
  const [width, setWidth] = useState(0);
  const columns = width < 520 ? 3 : width < 760 ? 4 : 5;
  const tile = Math.floor((width - GAP * (columns - 1)) / columns);
  return (
    <TabPage title="Poziom ekspercki">
      <Txt soft style={styles.lead}>
        Terminologia specjalistyczna według dziedzin. Tu nie ma kolejności: otwórz dowolny pakiet i włącz go do nauki. Nowe
        słowa będą przychodzić na zmianę z głównej drogi i z włączonych pakietów.
      </Txt>
      <View style={styles.fields} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 &&
          FIELDS.map((field) => (
            <View key={field.title} style={styles.field}>
              <Txt kind="heading" role="heading">
                {field.title}
              </Txt>
              <Txt kind="small" soft>
                {field.lead} {wordsN(field.packs.reduce((n, p) => n + packWords(words, p).length, 0))}.
              </Txt>
              <View style={styles.grid}>
                {field.packs.map((pack) => {
                  const stats = packStats(words, state.cards, pack);
                  const done = missingToPass(stats, state.settings.passPercent) === 0;
                  return (
                    <PackTile
                      key={pack}
                      pack={pack}
                      stats={stats}
                      state={done ? 'done' : state.expert.includes(pack) ? 'open' : 'off'}
                      width={tile}
                    />
                  );
                })}
              </View>
            </View>
          ))}
      </View>
    </TabPage>
  );
}

const styles = StyleSheet.create({
  lead: { maxWidth: 560 },
  fields: { gap: 32, marginTop: 6 },
  field: { gap: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: 24, marginTop: 10 },
});
