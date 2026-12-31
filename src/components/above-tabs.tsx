import type { PropsWithChildren } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-screens/experimental';

/**
 * Trzyma treść nad systemowym paskiem kart. iOS sam robi to tylko dla przewijanych ekranów,
 * a Android odsuwa treść bez naszej pomocy.
 */
export function AboveTabs({ children }: PropsWithChildren) {
  if (Platform.OS !== 'ios') return <View style={{ flex: 1 }}>{children}</View>;
  return (
    <SafeAreaView edges={{ bottom: true }} style={{ flex: 1 }}>
      {children}
    </SafeAreaView>
  );
}
