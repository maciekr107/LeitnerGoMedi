import 'expo-sqlite/localStorage/install';

import { createClient } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { SUPABASE_KEY, SUPABASE_URL } from '@/constants/backend';

import type { Remote } from './sync';

const web = Platform.OS === 'web';

/** Null, dopóki nie ma adresu projektu: aplikacja działa wtedy bez kont. */
export const supabase = SUPABASE_URL
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { storage: localStorage, flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: web },
    })
  : null;

/** Przycisk Google pokazuje się dopiero wtedy, gdy ktoś włączył tę metodę w panelu Supabase. */
export async function googleEnabled(): Promise<boolean> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } });
  return res.ok && (await res.json())?.external?.google === true;
}

/** Zwraca false, gdy ktoś zamknął okno Google. W przeglądarce strona po prostu przechodzi do Google. */
export async function signInWithGoogle(): Promise<boolean> {
  const redirectTo = Linking.createURL('/konto');
  const { data, error } = await supabase!.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: !web },
  });
  if (error) throw error;
  if (web) return true;
  const result = await WebBrowser.openAuthSessionAsync(data.url!, redirectTo);
  if (result.type !== 'success') return false;
  const code = Linking.parse(result.url).queryParams?.code;
  if (typeof code !== 'string') throw new Error('Google nie potwierdził logowania.');
  const session = await supabase!.auth.exchangeCodeForSession(code);
  if (session.error) throw session.error;
  return true;
}

/** Wiersz z postępem zalogowanej osoby. */
export function progressOf(user: string): Remote {
  const table = () => supabase!.from('progress');
  return {
    read: async (known) => {
      const head = await table().select('rev').eq('user_id', user).maybeSingle();
      if (head.error) throw head.error;
      if (!head.data || head.data.rev === known) return head.data;
      const full = await table().select('rev, data').eq('user_id', user).maybeSingle();
      if (full.error) throw full.error;
      return full.data;
    },
    write: async (data, rev) => {
      if (!rev) {
        const { error } = await table().insert({ data });
        if (error && error.code !== '23505') throw error;
        return !error;
      }
      const { data: rows, error } = await table().update({ data, rev: rev + 1 }).eq('user_id', user).eq('rev', rev).select('rev');
      if (error) throw error;
      return rows.length === 1;
    },
  };
}
