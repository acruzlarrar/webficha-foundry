import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import { isMember } from './cloud.js';
import { storage } from './storage.js';

/**
 * Estado de la cuenta:
 * disabled (sin Supabase) · loading · signedOut · needsInvite · ready
 */
export function useAccount() {
  const [state, setState] = useState({ status: supabase ? 'loading' : 'disabled', user: null });

  const check = useCallback(async (session) => {
    if (!session) {
      setState({ status: 'signedOut', user: null });
      return;
    }
    let member;
    try {
      member = await isMember();
    } catch {
      // Sin conexión: si ya habíamos guardado sus fichas, le dejamos verlas.
      member = !!storage.cloudCache(session.user.id);
    }
    setState({ status: member ? 'ready' : 'needsInvite', user: session.user });
  }, []);

  useEffect(() => {
    if (!supabase) return undefined;
    supabase.auth.getSession().then(({ data }) => check(data.session));
    // Supabase recomienda no llamar a la API dentro del callback; se aplaza un tick.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => check(session), 0);
    });
    return () => data.subscription.unsubscribe();
  }, [check]);

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    await check(data.session);
  }, [check]);

  return [state, refresh];
}
