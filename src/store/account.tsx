import type { User } from '@supabase/supabase-js';
import { createContext, type PropsWithChildren, use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { useNotice } from '@/components/notice';
import { emptyState } from '@/lib/leitner';
import { progressOf, supabase } from '@/lib/supabase';
import { syncOnce } from '@/lib/sync';
import { useApp } from '@/store/app-store';

/** W trakcie nauki postęp idzie na konto najwyżej raz na minutę; na urządzeniu zapisuje się od razu. */
const PAUSE = 60_000;

type Account = {
  /** Null bez logowania. */
  user: User | null;
  status: 'saving' | 'saved' | 'failed';
  sync: () => Promise<boolean>;
  signOut: () => Promise<void>;
};

const Context = createContext<Account | null>(null);

export function useAccount(): Account {
  const account = use(Context);
  if (!account) throw new Error('useAccount działa tylko wewnątrz AccountProvider');
  return account;
}

export function AccountProvider({ children }: PropsWithChildren) {
  const { state, current, restore } = useApp();
  const notice = useNotice();
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<Account['status']>('saved');
  const running = useRef<Promise<boolean> | null>(null);

  const sync = useCallback((): Promise<boolean> => {
    running.current ??= (async () => {
      setStatus('saving');
      try {
        const link = current().link;
        if (link) await syncOnce(progressOf(link.user), { state: current, commit: restore });
        setStatus('saved');
        return true;
      } catch {
        setStatus('failed');
        return false;
      } finally {
        running.current = null;
      }
    })();
    return running.current;
  }, [current, restore]);

  useEffect(() => {
    if (!supabase) return;
    const { auth } = supabase;
    const { data } = auth.onAuthStateChange((_event, session) => {
      // Ta sama osoba po odświeżeniu sesji to ten sam obiekt: nie ma czego zaczynać od nowa.
      setUser((u) => (u?.id === session?.user.id ? u : (session?.user ?? null)));
    });
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') auth.startAutoRefresh();
      else auth.stopAutoRefresh();
    });
    return () => {
      data.subscription.unsubscribe();
      sub.remove();
    };
  }, []);

  // Po zalogowaniu wiąże to urządzenie z kontem i łączy postępy.
  useEffect(() => {
    if (!user) return;
    const link = current().link;
    if (link && link.user !== user.id) {
      if (link.dirty) {
        notice(`Na tym urządzeniu jest niezapisany postęp konta ${link.email}. Zaloguj się na nie albo zrób kopię postępu.`);
        supabase!.auth.signOut({ scope: 'local' });
        return;
      }
      restore(emptyState);
    }
    if (link?.user !== user.id) {
      restore((s) => ({ ...s, link: { user: user.id, email: user.email ?? '', rev: 0, dirty: false } }));
    }
    sync();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' || current().link?.dirty) sync();
    });
    return () => sub.remove();
  }, [user, current, restore, sync, notice]);

  const waiting = user !== null && state.link?.dirty === true;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(sync, PAUSE);
    return () => clearInterval(timer);
  }, [waiting, sync]);

  const signOut = useCallback(async () => {
    // Postęp znika z urządzenia dopiero wtedy, gdy na pewno jest na koncie.
    if (!(await sync()) || current().link?.dirty) {
      throw new Error('Nie udało się zapisać postępu na koncie. Sprawdź połączenie i spróbuj jeszcze raz.');
    }
    const { error } = await supabase!.auth.signOut({ scope: 'local' });
    if (error) throw error;
    restore(emptyState);
  }, [current, restore, sync]);

  const value = useMemo(() => ({ user, status, sync, signOut }), [user, status, sync, signOut]);
  return <Context value={value}>{children}</Context>;
}
