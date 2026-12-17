"use client";

import { useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { useRole } from "@/lib/roles";
import type { PlanId } from "@/lib/plans";

/** Pays proposés pour le numéro Mobile Money (code ISO, indicatif). */
const COUNTRIES: [string, string, string][] = [
  ["CD", "RD Congo", "+243"], ["CG", "Congo", "+242"], ["CI", "Côte d'Ivoire", "+225"], ["SN", "Sénégal", "+221"],
  ["CM", "Cameroun", "+237"], ["BJ", "Bénin", "+229"], ["BF", "Burkina Faso", "+226"], ["ML", "Mali", "+223"],
  ["TG", "Togo", "+228"], ["NE", "Niger", "+227"], ["GN", "Guinée", "+224"], ["GA", "Gabon", "+241"],
  ["TD", "Tchad", "+235"], ["BI", "Burundi", "+257"], ["RW", "Rwanda", "+250"], ["GH", "Ghana", "+233"],
  ["NG", "Nigeria", "+234"], ["KE", "Kenya", "+254"], ["MA", "Maroc", "+212"], ["TN", "Tunisie", "+216"],
  ["FR", "France", "+33"], ["BE", "Belgique", "+32"], ["CA", "Canada", "+1"], ["US", "États-Unis", "+1"],
];

type Target = { kind: "abonnement"; plan: PlanId } | { kind: "produit"; productId: string };
export type PayResult = { status: string; message?: string; error?: string; code?: number };

/**
 * Formulaire de paiement Chariow : nom, téléphone et pays, puis redirection vers la page de paiement
 * Chariow (Mobile Money ou carte). Le serveur garde la clé API ; le navigateur ne la voit jamais.
 */
export function PayForm({ target, label, onUnavailable }: { target: Target; label: string; onUnavailable?: (msg: string) => void }) {
  const { profile } = useRole();
  const [first, ...rest] = (profile?.full_name ?? "").trim().split(/\s+/);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMsg(null); setOk(null); setBusy(true);
    const f = new FormData(e.currentTarget);
    const { data } = (await getSupabase()?.auth.getSession()) ?? { data: { session: null } };
    const token = data.session?.access_token;
    if (!token) { setBusy(false); return setMsg("Session expirée : reconnectez-vous."); }
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        ...target,
        firstName: f.get("first"), lastName: f.get("last"), phone: f.get("phone"), countryCode: f.get("country"),
      }),
    }).catch(() => null);
    const json = (await res?.json().catch(() => null)) as { url?: string; redirect?: string; status?: string; message?: string; error?: string } | null;
    if (json?.url) { window.location.href = json.url; return; }
    if (json?.redirect) { window.location.href = json.redirect; return; }
    setBusy(false);
    if (json?.status === "deja_achete") return setOk(json.message ?? "Déjà acheté.");
    const err = json?.error ?? "Connexion impossible, réessayez.";
    if (res?.status === 409 && onUnavailable) return onUnavailable(err);
    setMsg(err);
  }

  return (
    <form className="pay-form" onSubmit={submit}>
      <div className="pay-row">
        <label>Prénom<input name="first" required maxLength={50} defaultValue={first ?? ""} autoComplete="given-name" /></label>
        <label>Nom<input name="last" required maxLength={50} defaultValue={rest.join(" ")} autoComplete="family-name" /></label>
      </div>
      <div className="pay-row">
        <label>Pays du numéro
          <select name="country" defaultValue={profile?.country_code?.toUpperCase() || "CD"}>
            {COUNTRIES.map(([c, n, d]) => <option key={c} value={c}>{n} ({d})</option>)}
          </select>
        </label>
        <label>Téléphone (Mobile Money)<input name="phone" required inputMode="tel" pattern="[0-9 ]{6,20}" placeholder="ex. 812345678" autoComplete="tel-national" /></label>
      </div>
      {msg && <p role="alert" className="pay-err">{msg}</p>}
      {ok && <p className="sub-ok">{ok}</p>}
      <button className="btn primary" disabled={busy}>{busy ? "Ouverture du paiement…" : label}</button>
      <p className="muted pay-note">Paiement sécurisé par Chariow : Mobile Money ou carte. Vous revenez sur Okours une fois le paiement terminé.</p>
    </form>
  );
}
