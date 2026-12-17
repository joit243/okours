"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "./supabase";
import { useSessionUser } from "./session";

/** Indique si l'utilisateur connecté est administrateur (drapeau is_admin du profil). */
export function useIsAdmin() {
  const { user, loading } = useSessionUser();
  const [isAdmin, setIsAdmin] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (loading) return;
    const supabase = getSupabase();
    if (!supabase || !user) {
      setIsAdmin(false);
      setChecking(false);
      return;
    }
    supabase.from("profiles").select("is_admin").eq("id", user.id).single().then(({ data }) => {
      setIsAdmin(Boolean(data?.is_admin));
      setChecking(false);
    });
  }, [user, loading]);

  return { isAdmin, loading: loading || checking, user };
}
