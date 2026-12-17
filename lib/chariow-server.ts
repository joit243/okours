import { createClient } from "@supabase/supabase-js";
import type { PlanId } from "./plans";

/*
 * Paiement Chariow, côté serveur uniquement.
 * Les secrets restent dans les variables d'environnement Vercel, jamais dans le dépôt :
 *   CHARIOW_API_KEY          clé API Chariow (sk_…)
 *   CHARIOW_PULSE_SECRET     secret de signature des Pulses (whsec_…)
 *   OKOURS_PAYMENT_TOKEN     jeton qui autorise l'enregistrement des paiements en base
 *   CHARIOW_PRODUCT_CREATEUR / _CREATEUR_PRO / _MEMBRE   produits Chariow des abonnements
 */
const API = process.env.CHARIOW_API_BASE_URL || "https://api.chariow.com/v1";

export class PaymentError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

export function paymentToken(): string {
  const t = process.env.OKOURS_PAYMENT_TOKEN;
  if (!t) throw new PaymentError("Le paiement n'est pas encore configuré sur ce serveur.", 503);
  return t;
}

export async function chariow<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const key = process.env.CHARIOW_API_KEY;
  if (!key) throw new PaymentError("Le paiement n'est pas encore configuré sur ce serveur.", 503);
  const res = await fetch(`${API}${path}`, {
    method: init?.method ?? "GET",
    headers: { Authorization: `Bearer ${key}`, Accept: "application/json", "Content-Type": "application/json" },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (json as { message?: string }).message;
    throw new PaymentError(msg ? `Chariow : ${msg}` : `Chariow a répondu ${res.status}.`, res.status >= 500 ? 502 : 400);
  }
  return json as T;
}

/** Client Supabase sans session, pour les fonctions protégées par le jeton serveur. */
export function serverDb(accessToken?: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) throw new PaymentError("Base de données non configurée.", 503);
  return createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: accessToken ? { headers: { Authorization: `Bearer ${accessToken}` } } : undefined,
  });
}

export function planProduct(plan: PlanId): string | null {
  const env: Partial<Record<PlanId, string | undefined>> = {
    createur: process.env.CHARIOW_PRODUCT_CREATEUR,
    createur_pro: process.env.CHARIOW_PRODUCT_CREATEUR_PRO,
    membre: process.env.CHARIOW_PRODUCT_MEMBRE,
  };
  return env[plan]?.trim() || null;
}

type Amount = { value: number; currency: string };
export type Sale = { id: string; status: string; amount?: Amount };

/**
 * Lit la vente directement chez Chariow (source de vérité) puis met la base à jour :
 * abonnement +30 jours, ou commande avec 2 % de commission. Sans effet si déjà fait.
 */
export async function confirmSale(saleId: string): Promise<string> {
  if (!/^sal_[A-Za-z0-9]+$/.test(saleId)) return "inconnu";
  const { data: sale } = await chariow<{ data: Sale }>(`/sales/${encodeURIComponent(saleId)}`);
  const { data, error } = await serverDb().rpc("payment_confirm", {
    p_token: paymentToken(), p_sale: sale.id, p_status: sale.status,
    p_amount: sale.amount?.value ?? null, p_currency: sale.amount?.currency ?? null,
  });
  if (error) throw new PaymentError("Enregistrement du paiement impossible.", 500);
  return String(data);
}
