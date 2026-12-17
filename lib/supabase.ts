import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Client Supabase. Les clés viennent des variables d'environnement (voir .env.example).
 * Tant qu'elles ne sont pas définies, renvoie null : l'app garde ses données d'exemple.
 */
let client: SupabaseClient | null | undefined;

export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  client = url && anonKey ? createClient(url, anonKey) : null;
  return client;
}
