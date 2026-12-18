"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getSupabase } from "@/lib/supabase";
import { useRole } from "@/lib/roles";
import { loginThen } from "@/lib/links";
import { plans } from "@/lib/plans";

type Result = { status?: string; kind?: string; plan?: string | null; error?: string };

/** Retour de Chariow : on vérifie la vente côté serveur, puis on affiche le résultat. */
function Merci() {
  const ref = useSearchParams().get("ref") ?? "";
  const { user, loading, refresh } = useRole();
  const [res, setRes] = useState<Result | null>(null);
  const [tries, setTries] = useState(0);

  // Affichée dans la fenêtre de paiement d'Okours : on prévient la page principale.
  useEffect(() => {
    if (ref && window.parent !== window) window.parent.postMessage({ okours: "paiement", ref }, window.location.origin);
  }, [ref]);

  useEffect(() => {
    if (loading || !user || !ref) return;
    let stop = false;
    (async () => {
      const { data } = (await getSupabase()?.auth.getSession()) ?? { data: { session: null } };
      const r = await fetch("/api/chariow/verifier", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` },
        body: JSON.stringify({ ref }),
      }).then((x) => x.json() as Promise<Result>).catch((): Result => ({ error: "Connexion impossible." }));
      if (stop) return;
      setRes(r);
      if (r.status === "payee") refresh();
      // Mobile Money peut prendre quelques instants : on revérifie jusqu'à 6 fois.
      if (r.status === "en_attente" && tries < 6) setTimeout(() => !stop && setTries((t) => t + 1), 5000);
    })();
    return () => { stop = true; };
  }, [loading, user, ref, tries, refresh]);

  if (!loading && !user) return <p>Connectez-vous pour voir votre paiement. <Link className="ok-link" href={loginThen(`/paiement/merci?ref=${ref}`)}>Se connecter</Link></p>;
  if (!ref) return <p className="muted">Aucun paiement à vérifier.</p>;

  const planName = plans.find((p) => p.id === res?.plan)?.name;
  return (
    <section className="pay-status" aria-live="polite">
      {!res && <><span className="pg-kicker">Paiement</span><h1>Vérification en cours…</h1><p className="muted">Nous confirmons votre paiement auprès de Chariow.</p></>}
      {res?.status === "payee" && (
        <>
          <span className="pg-kicker">Paiement confirmé</span>
          <h1>Merci, c'est payé ✓</h1>
          {res.kind === "abonnement"
            ? <><p>Votre formule {planName} est active pour 30 jours.</p><Link className="btn primary" href="/espace-createur">Ouvrir mon espace créateur</Link></>
            : <><p>Votre achat est enregistré. Le lien d'accès vous est aussi envoyé par e-mail par Chariow.</p><Link className="btn primary" href="/compte">Voir mon compte</Link></>}
        </>
      )}
      {res?.status === "en_attente" && (
        <><span className="pg-kicker">Paiement</span><h1>Paiement en attente</h1>
          <p>Chariow n'a pas encore reçu la confirmation. Validez le paiement sur votre téléphone si on vous le demande : cette page se met à jour toute seule.</p>
          {tries >= 6 && <button className="btn" onClick={() => setTries(0)}>Vérifier à nouveau</button>}</>
      )}
      {(res?.status === "echouee" || res?.status === "abandonnee") && (
        <><span className="pg-kicker">Paiement</span><h1>Paiement non abouti</h1><p>Aucun montant n'a été validé. Vous pouvez réessayer.</p>
          <Link className="btn primary" href={res.kind === "abonnement" ? `/abonnement?plan=${res.plan}` : "/boutique"}>Réessayer</Link></>
      )}
      {res?.error && <><span className="pg-kicker">Paiement</span><h1>Vérification impossible</h1><p>{res.error}</p><Link className="btn" href="/compte">Mon compte</Link></>}
    </section>
  );
}

export default function Page() {
  return <Suspense fallback={<p className="muted">Chargement…</p>}><Merci /></Suspense>;
}
