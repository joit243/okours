"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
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
  const [checkout, setCheckout] = useState<{ url: string; ref: string } | null>(null);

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
    const json = (await res?.json().catch(() => null)) as { url?: string; ref?: string; redirect?: string; status?: string; message?: string; error?: string } | null;
    if (json?.url && json.ref) { setBusy(false); setCheckout({ url: json.url, ref: json.ref }); return; }
    if (json?.url) { window.location.href = json.url; return; }
    if (json?.redirect) { window.location.href = json.redirect; return; }
    setBusy(false);
    if (json?.status === "deja_achete") return setOk(json.message ?? "Déjà acheté.");
    const err = json?.error ?? "Connexion impossible, réessayez.";
    if (res?.status === 409 && onUnavailable) return onUnavailable(err);
    setMsg(err);
  }

  return (
    <>
    {checkout && <PayModal url={checkout.url} reference={checkout.ref} onClose={() => setCheckout(null)} />}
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
      <p className="muted pay-note">Paiement sécurisé par Chariow : Mobile Money ou carte, sans quitter Okours.</p>
    </form>
    </>
  );
}

type Verified = { status?: string; kind?: string; plan?: string | null; error?: string };

/**
 * Fenêtre de paiement : la page Chariow s'affiche dans Okours (iframe autorisée par Chariow).
 * Okours vérifie le paiement côté serveur toutes les 4 secondes et affiche le résultat ici même.
 */
function PayModal({ url, reference, onClose }: { url: string; reference: string; onClose: () => void }) {
  const { refresh } = useRole();
  const [res, setRes] = useState<Verified | null>(null);
  const paid = res?.status === "payee";
  const failed = res?.status === "echouee" || res?.status === "abandonnee";

  const verify = useCallback(async () => {
    const { data } = (await getSupabase()?.auth.getSession()) ?? { data: { session: null } };
    const r = await fetch("/api/chariow/verifier", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` },
      body: JSON.stringify({ ref: reference }),
    }).then((x) => x.json() as Promise<Verified>).catch((): Verified => ({}));
    setRes(r);
    if (r.status === "payee") refresh();
    return r.status;
  }, [reference, refresh]);

  useEffect(() => {
    if (paid || failed) return;
    const t = setInterval(verify, 4000);
    const onMsg = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.data?.okours === "paiement" && e.data?.ref === reference) verify();
    };
    window.addEventListener("message", onMsg);
    document.body.style.overflow = "hidden";
    return () => { clearInterval(t); window.removeEventListener("message", onMsg); document.body.style.overflow = ""; };
  }, [verify, paid, failed, reference]);

  return (
    <div className="pay-modal" role="dialog" aria-modal="true" aria-label="Paiement Chariow">
      <div className="pay-modal-box">
        <div className="pay-modal-head">
          <b>{paid ? "Paiement confirmé" : "Paiement sécurisé · Chariow"}</b>
          <button type="button" className="btn" onClick={onClose}>{paid ? "Fermer" : "Annuler"}</button>
        </div>
        {paid ? (
          <div className="pay-modal-done">
            <h2>Merci, c'est payé ✓</h2>
            {res?.kind === "abonnement"
              ? <><p>Votre formule est active pour 30 jours.</p><Link className="btn primary" href="/espace-createur">Ouvrir mon espace créateur</Link></>
              : <><p>Votre achat est enregistré. Chariow vous envoie aussi le lien d'accès par e-mail.</p><Link className="btn primary" href="/compte">Voir mon compte</Link></>}
          </div>
        ) : failed ? (
          <div className="pay-modal-done">
            <h2>Paiement non abouti</h2>
            <p>Aucun montant n'a été validé. Vous pouvez fermer cette fenêtre et réessayer.</p>
          </div>
        ) : (
          <>
            <iframe className="pay-frame" src={url} title="Paiement Chariow" allow="payment" />
            <p className="muted pay-note">Validez le paiement sur votre téléphone si on vous le demande : cette fenêtre se met à jour toute seule. La page ne s'affiche pas ? <a className="ok-link" style={{ margin: 0 }} href={url} target="_blank" rel="noopener noreferrer">Ouvrir le paiement dans un nouvel onglet</a></p>
          </>
        )}
      </div>
    </div>
  );
}
