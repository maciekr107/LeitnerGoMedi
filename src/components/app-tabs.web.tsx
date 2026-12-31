import { TabList, type TabListProps, Tabs, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { RADIUS, useTheme, WIDE } from '@/constants/theme';

import { Icon, type IconName, Txt } from './ui';

const TABS = [
  { name: 'index', href: '/', label: 'Pudełko', icon: 'box' },
  { name: 'pakiety', href: '/pakiety', label: 'Pakiety', icon: 'packs' },
  { name: 'ekspert', href: '/ekspert', label: 'Ekspert', icon: 'expert' },
  { name: 'statystyki', href: '/statystyki', label: 'Statystyki', icon: 'stats' },
  { name: 'ustawienia', href: '/ustawienia', label: 'Ustawienia', icon: 'settings' },
] as const;

/** Przeglądarka: menu u góry na szerokim ekranie, u dołu na wąskim. */
export default function AppTabs() {
  const wide = useWindowDimensions().width >= WIDE;
  const list = (
    <TabList asChild>
      <Bar wide={wide}>
        {TABS.map((x) => (
          <TabTrigger key={x.name} name={x.name} href={x.href} asChild>
            <TabButton icon={x.icon} wide={wide}>
              {x.label}
            </TabButton>
          </TabTrigger>
        ))}
      </Bar>
    </TabList>
  );
  return (
    <Tabs>
      {wide && list}
      <TabSlot style={styles.slot} />
      {!wide && list}
    </Tabs>
  );
}

function Bar({ wide, children, ...props }: TabListProps & { wide: boolean }) {
  const t = useTheme();
  if (!wide) {
    return (
      <View {...props} role="navigation" style={[styles.bottom, { backgroundColor: t.sheet }]}>
        {children}
      </View>
    );
  }
  return (
    <View {...props} role="navigation" style={styles.top}>
      <Txt kind="heading" style={styles.brand}>
        LeitnerGoMedi
      </Txt>
      {children}
    </View>
  );
}

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> &
  Pick<ComponentProps<typeof Pressable>, 'ref'> & { icon: IconName; wide: boolean };

function TabButton({ children, isFocused, icon, wide, ...props }: TabButtonProps) {
  const t = useTheme();
  const color = isFocused ? t.accent : t.soft;
  return (
    <Pressable
      {...props}
      aria-current={isFocused ? 'page' : undefined}
      style={[wide ? styles.topItem : styles.bottomItem, wide && isFocused && { backgroundColor: t.sheet }]}>
      <Icon name={icon} size={wide ? 20 : 24} color={color} />
      <Txt kind={wide ? 'strong' : 'small'} color={color} style={wide ? null : styles.bottomLabel}>
        {children}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  slot: { flex: 1 },
  top: {
    flexDirection: 'row', alignItems: 'center', gap: 4, height: 68, paddingHorizontal: 32,
    width: '100%', maxWidth: 1240, alignSelf: 'center',
  },
  brand: { marginRight: 'auto' },
  topItem: {
    flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 14, borderRadius: RADIUS.control,
  },
  bottom: { flexDirection: 'row', height: 64, paddingHorizontal: 6 },
  bottomItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  bottomLabel: { fontSize: 13, lineHeight: 16 },
});
