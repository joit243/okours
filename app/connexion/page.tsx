"use client";

import { useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/supabase";
import { useSessionUser } from "@/lib/session";

// Connexion et inscription par e-mail et mot de passe, via Supabase Auth.
export default function Connexion() {
  const { user, loading } = useSessionUser();
  const [mode, setMode] = useState<"connexion" | "inscription">("connexion");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const supabase = getSupabase();
    if (!supabase) return setMessage("Supabase n'est pas configuré (variables d'environnement).");
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    const name = String(f.get("name") ?? "").trim();
    if (!email || password.length < 8) return setMessage("E-mail requis, mot de passe d'au moins 8 caractères.");

    setBusy(true);
    setMessage(null);
    const result = mode === "connexion"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { data: { full_name: name || "Membre" } } });
    setBusy(false);

    if (result.error) return setMessage(result.error.message);
    setMessage(mode === "connexion" ? "Connecté." : "Compte créé. Vérifiez votre e-mail si la confirmation est activée.");
  }

  async function signOut() {
    await getSupabase()?.auth.signOut();
    setMessage("Déconnecté.");
  }

  if (loading) return <p className="muted">Chargement…</p>;

  if (user) {
    return (
      <div className="panel" style={{ maxWidth: 480 }}>
        <h1>Vous êtes connecté</h1>
        <p className="muted" style={{ margin: "10px 0 16px" }}>{user.email}</p>
        <button className="btn" onClick={signOut}>Se déconnecter</button>
      </div>
    );
  }

  return (
    <>
      <header className="pg-hero"><span className="pg-kicker">Okours academy</span><h1>{mode === "connexion" ? "Connexion" : "Créer un compte"}</h1></header>
      <form className="panel" onSubmit={onSubmit} style={{ maxWidth: 480, display: "grid", gap: 14 }}>
        {mode === "inscription" && (
          <label>Nom complet<input name="name" type="text" className="field" /></label>
        )}
        <label>E-mail<input name="email" type="email" required className="field" /></label>
        <label>Mot de passe<input name="password" type="password" required minLength={8} className="field" /></label>
        {message && <p role="status" className="muted">{message}</p>}
        <div className="row">
          <button className="btn primary" type="submit" disabled={busy}>{mode === "connexion" ? "Se connecter" : "Créer mon compte"}</button>
          <span className="spacer" />
          <button type="button" className="btn" onClick={() => setMode(mode === "connexion" ? "inscription" : "connexion")}>
            {mode === "connexion" ? "Pas de compte ?" : "J'ai déjà un compte"}
          </button>
        </div>
      </form>
    </>
  );
}
