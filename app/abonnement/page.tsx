"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getSupabase } from "@/lib/supabase";
import { isSubscriptionActive, useRole } from "@/lib/roles";
import { plans, SALES_COMMISSION_RATE } from "@/lib/plans";
import { formatMoney } from "@/lib/currency";
import { loginThen } from "@/lib/links";

/*
 * Prise d'abonnement. Le paiement Chariow n'est pas encore branché (clé API attendue) :
 * la demande est enregistrée « en attente » et l'équipe Okours l'active.
 */
function Abonnement() {
  const params = useSearchParams();
  const router = useRouter();
  const { user, profile, loading, refresh } = useRole();
  const paid = plans.filter((p) => p.monthlyPriceUsd > 0);
  const [planId, setPlanId] = useState(paid.find((p) => p.id === params.get("plan"))?.id ?? "createur");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const plan = paid.find((p) => p.id === planId)!;
  const here = `/abonnement?plan=${planId}`;

  useEffect(() => { if (!loading && !user) router.replace(loginThen(here, true)); }, [loading, user, router, here]);
  useEffect(() => {
    if (!user) return;
    getSupabase()?.from("subscription_requests").select("plan").eq("user_id", user.id).eq("status", "en_attente").maybeSingle()
      .then(({ data }) => setPending((data as { plan: string } | null)?.plan ?? null));
  }, [user, state]);

  if (loading || !user) return <p className="muted">Chargement…</p>;

  async function confirm() {
    setState("busy");
    const c = getSupabase()!;
    await c.from("subscription_requests").update({ status: "annulee" }).eq("user_id", user!.id).eq("status", "en_attente");
    const { error } = await c.from("subscription_requests").insert({ user_id: user!.id, plan: planId });
    if (error) { setState("idle"); return setMsg(error.message); }
    setState("done");
    refresh();
  }

  const current = profile?.role === planId && isSubscriptionActive(profile);
  const endsAt = profile?.subscription_ends_at ? new Date(profile.subscription_ends_at).toLocaleDateString("fr-FR") : null;

  return (
    <>
      <header className="pg-hero"><span className="pg-kicker">Abonnement</span><h1>Choisissez votre formule</h1><p className="pg-lead">Facturation mensuelle. Commission Okours : {SALES_COMMISSION_RATE * 100} % sur chaque vente.</p></header>

      <div className="sub-plans" role="radiogroup" aria-label="Formules">
        {paid.map((p) => (
          <button key={p.id} role="radio" aria-checked={planId === p.id} className={planId === p.id ? "sub-plan on" : "sub-plan"} onClick={() => { setPlanId(p.id); setState("idle"); }}>
            <span className="sub-radio" aria-hidden="true" />
            <b>{p.name}</b>
            <span className="sub-price">{formatMoney(p.monthlyPriceUsd, "USD")} / mois</span>
            <span className="muted">{p.summary}</span>
          </button>
        ))}
      </div>

      <section className="panel sub-recap">
        <h2>Récapitulatif</h2>
        <div className="sub-line"><span>Formule</span><b>{plan.name}</b></div>
        <div className="sub-line"><span>Prix</span><b>{formatMoney(plan.monthlyPriceUsd, "USD")} / mois</b></div>
        <div className="sub-line"><span>Durée</span><b>30 jours, renouvelable</b></div>
        <ul className="muted">{plan.features.map((f) => <li key={f}>{f}</li>)}</ul>
        <div className="sub-line"><span>Paiement</span><b>Mobile Money ou carte, via Chariow</b></div>

        {current && state !== "done" && (
          <p className="sub-ok">Votre formule {plan.name} est active jusqu'au {endsAt}. Vous pouvez la renouveler : 30 jours seront ajoutés. <Link href="/espace-createur" className="ok-link" style={{ margin: 0 }}>Aller au tableau de bord →</Link></p>
        )}
        {state === "done" ? (
          <div className="sub-ok">
            <b>Demande enregistrée.</b>
            <p>Le paiement en ligne Chariow arrive bientôt. En attendant, l'équipe Okours active votre formule « {plan.name} » et vous recevez l'accès.</p>
            <Link href="/compte" className="btn primary" style={{ marginTop: 10 }}>Voir mon compte</Link>
          </div>
        ) : (
          <>
            {pending && <p className="muted" style={{ marginTop: 10 }}>Vous avez déjà une demande « {plans.find((p) => p.id === pending)?.name} » en attente. Confirmer la remplacera.</p>}
            {msg && <p role="alert" style={{ color: "#c0392b", marginTop: 10 }}>{msg}</p>}
            <button className="btn primary sub-go" onClick={confirm} disabled={state === "busy"}>
              {state === "busy" ? "Enregistrement…" : current ? `Renouveler ${plan.name} (+30 jours)` : `Choisir ${plan.name}`}
            </button>
            <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>Le paiement en ligne sera activé dès le branchement de Chariow. Aucun montant n'est prélevé aujourd'hui.</p>
          </>
        )}
      </section>
    </>
  );
}

export default function Page() {
  return <Suspense fallback={<p className="muted">Chargement…</p>}><Abonnement /></Suspense>;
}
