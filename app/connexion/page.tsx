"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getSupabase } from "@/lib/supabase";
import { useSessionUser } from "@/lib/session";

// Connexion et inscription par e-mail et mot de passe, via Supabase Auth.
// ?suite=/chemin renvoie la personne là où elle allait après la connexion.
function ConnexionForm() {
  const { user, loading } = useSessionUser();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("suite")?.startsWith("/") ? params.get("suite")! : "/compte";
  const [mode, setMode] = useState<"connexion" | "inscription">(params.get("mode") === "inscription" ? "inscription" : "connexion");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (!loading && user) router.replace(next); }, [user, loading, next, router]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const supabase = getSupabase();
    if (!supabase) return setMessage("Supabase n'est pas configuré (variables d'environnement).");
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    const name = String(f.get("name") ?? "").trim();
    if (!email || password.length < 8) return setMessage("E-mail requis, mot de passe d'au moins 8 caractères.");
    if (mode === "inscription" && !name) return setMessage("Indiquez votre nom complet.");

    setBusy(true);
    setMessage(null);
    const result = mode === "connexion"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { data: { full_name: name } } });
    setBusy(false);

    if (result.error) return setMessage(result.error.message);
    if (mode === "inscription" && !result.data.session) return setMessage("Compte créé. Ouvrez l'e-mail de confirmation, puis connectez-vous.");
    router.replace(next);
  }

  if (loading || user) return <p className="muted">Chargement…</p>;

  return (
    <div className="auth-wrap">
      <div className="auth-side">
        <span className="brand-mark" aria-hidden="true">ok.</span>
        <h1>{mode === "connexion" ? "Bon retour sur Okours" : "Rejoignez Okours"}</h1>
        <p>Apprenez, vendez vos produits et rejoignez des communautés, avec un seul compte.</p>
        <ul>
          <li>Accès aux cours et à la boutique</li>
          <li>Abonnement créateur quand vous êtes prêt</li>
          <li>Candidature formateur en ligne</li>
        </ul>
      </div>
      <form className="panel auth-form" onSubmit={onSubmit}>
        <div className="auth-switch" role="tablist">
          <button type="button" role="tab" aria-selected={mode === "connexion"} className={mode === "connexion" ? "on" : ""} onClick={() => setMode("connexion")}>Connexion</button>
          <button type="button" role="tab" aria-selected={mode === "inscription"} className={mode === "inscription" ? "on" : ""} onClick={() => setMode("inscription")}>Créer un compte</button>
        </div>
        {mode === "inscription" && <label>Nom complet<input name="name" type="text" className="field" autoComplete="name" /></label>}
        <label>E-mail<input name="email" type="email" required className="field" autoComplete="email" /></label>
        <label>Mot de passe<input name="password" type="password" required minLength={8} className="field" autoComplete={mode === "connexion" ? "current-password" : "new-password"} /></label>
        {message && <p role="status" className="auth-msg">{message}</p>}
        <button className="btn primary" type="submit" disabled={busy}>{busy ? "Patientez…" : mode === "connexion" ? "Se connecter" : "Créer mon compte"}</button>
      </form>
    </div>
  );
}

export default function Connexion() {
  return <Suspense fallback={<p className="muted">Chargement…</p>}><ConnexionForm /></Suspense>;
}
