import { createContext, type PropsWithChildren, use, useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RADIUS, useTheme } from '@/constants/theme';
import { speak } from '@/lib/speech';
import { useApp } from '@/store/app-store';

import { Txt } from './ui';

const Context = createContext<(text: string) => void>(() => {});
export const useNotice = () => use(Context);

/** Krótki komunikat u góry ekranu; u dołu zasłaniałby przyciski i klawiaturę. */
export function NoticeProvider({ children }: PropsWithChildren) {
  const t = useTheme();
  const { top } = useSafeAreaInsets();
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    if (!text) return;
    const timer = setTimeout(() => setText(null), 5000);
    return () => clearTimeout(timer);
  }, [text]);
  return (
    <Context value={setText}>
      {children}
      {text && (
        <Animated.View
          entering={FadeIn.duration(160)}
          exiting={FadeOut.duration(120)}
          role="alert"
          style={[styles.box, { top: top + 12, backgroundColor: t.ink }]}>
          <Txt kind="small" color={t.table}>
            {text}
          </Txt>
        </Animated.View>
      )}
    </Context>
  );
}

let warned = false;
/** Czyta słowo. Przy czytaniu automatycznym o braku głosu mówi tylko raz. */
export function useSay() {
  const notice = useNotice();
  const accent = useApp().state.settings.accent;
  const busy = useRef(false);
  return useCallback(
    async (en: string, { slow = false, auto = false } = {}) => {
      if (busy.current) return;
      busy.current = true;
      const ok = await speak(en, accent, slow).catch(() => false);
      busy.current = false;
      if (ok || (auto && warned)) return;
      warned = true;
      notice('To urządzenie nie ma angielskiego głosu. W przeglądarce działa w Edge i Chrome, a w telefonie głos dodasz w ustawieniach mowy.');
    },
    [accent, notice],
  );
}

const styles = StyleSheet.create({
  box: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: 460,
    marginHorizontal: 16,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: RADIUS.control,
  },
});
