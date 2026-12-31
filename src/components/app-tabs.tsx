import { NativeTabs } from 'expo-router/native-tabs';

import { FONT, useTheme } from '@/constants/theme';

/** Android i iOS: systemowy pasek kart. Przeglądarka ma własny w app-tabs.web.tsx. */
export default function AppTabs() {
  const t = useTheme();
  return (
    <NativeTabs
      backgroundColor={t.sheet}
      indicatorColor={t.table}
      tintColor={t.accent}
      labelStyle={{ fontFamily: FONT.medium }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Pudełko</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'tray.full', selected: 'tray.full.fill' }} md="inbox" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="pakiety">
        <NativeTabs.Trigger.Label>Pakiety</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'square.grid.2x2', selected: 'square.grid.2x2.fill' }} md="grid_view" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="ekspert">
        <NativeTabs.Trigger.Label>Ekspert</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'graduationcap', selected: 'graduationcap.fill' }} md="school" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="statystyki">
        <NativeTabs.Trigger.Label>Statystyki</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'chart.bar', selected: 'chart.bar.fill' }} md="bar_chart" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="ustawienia">
        <NativeTabs.Trigger.Label>Ustawienia</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} md="settings" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
