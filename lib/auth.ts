import { getSupabase } from "./supabase";

export type CurrentUser = { id: string; email: string | null };

/** Utilisateur connecté, ou null. Renvoie null tant que Supabase n'est pas configuré. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user ? { id: data.user.id, email: data.user.email ?? null } : null;
}
