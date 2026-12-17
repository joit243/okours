"use client";

import { useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/supabase";
import { useSessionUser } from "@/lib/session";
import { AdminApplications } from "@/components/AdminTools";
import { HiddenForStaff } from "@/components/RoleGates";

// Candidature formateur. L'envoi n'est pas encore connecté à un serveur :
// le formulaire valide les champs et affiche une confirmation locale.
export default function DevenirFormateur() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { user } = useSessionUser();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const topic = String(data.get("topic") ?? "").trim();
    if (!name || !email || !topic) {
      setError("Renseignez votre nom, votre e-mail et votre domaine d'expertise.");
      return;
    }
    setError(null);
    const supabase = getSupabase();
    if (supabase) {
      if (!user) return setError("Connectez-vous d'abord pour envoyer votre candidature.");
      const bio = String(data.get("bio") ?? "").trim();
      const { error: insertError } = await supabase.from("trainer_applications").insert({ user_id: user.id, expertise: topic, bio: bio || null });
      if (insertError) return setError(insertError.message);
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div className="panel" style={{ maxWidth: 560 }}>
        <h1>Candidature reçue</h1>
        <p className="muted" style={{ marginTop: 10 }}>Merci. L'équipe Okours examinera votre dossier et reviendra vers vous.</p>
      </div>
    );
  }

  return (
    <>
      <header className="pg-hero"><span className="pg-kicker">Okours academy</span><h1>Devenir formateur</h1><p className="pg-lead">Rejoignez l'académie Okours : publiez des cours et accompagnez vos élèves.</p></header>
      <AdminApplications />
      <HiddenForStaff>
      <form className="panel" onSubmit={onSubmit} style={{ maxWidth: 560, display: "grid", gap: 14 }} noValidate>
        <label>Nom complet<input name="name" type="text" required style={fieldStyle} /></label>
        <label>E-mail<input name="email" type="email" required style={fieldStyle} /></label>
        <label>Domaine d'expertise<input name="topic" type="text" required style={fieldStyle} /></label>
        <label>Présentation et expérience<textarea name="bio" rows={4} style={fieldStyle} /></label>
        {error && <p role="alert" style={{ color: "#c0392b" }}>{error}</p>}
        <div><button className="btn primary" type="submit">Envoyer ma candidature</button></div>
      </form>
      </HiddenForStaff>
    </>
  );
}

const fieldStyle = {
  display: "block", width: "100%", marginTop: 6, padding: "10px 12px", borderRadius: 12,
  border: "1px solid var(--line)", background: "var(--bg)", color: "var(--ink)", font: "inherit",
} as const;
