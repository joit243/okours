"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "./supabase";

export type SessionUser = { id: string; email: string | null } | null;

/** Utilisateur connecté côté navigateur. `loading` reste vrai le temps de la lecture. */
export function useSessionUser() {
  const [user, setUser] = useState<SessionUser>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setLoading(false);
      return;
    }
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user ? { id: data.user.id, email: data.user.email ?? null } : null);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ? { id: session.user.id, email: session.user.email ?? null } : null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  return { user, loading };
}
