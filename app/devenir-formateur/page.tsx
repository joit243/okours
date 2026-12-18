"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/supabase";
import { useRole } from "@/lib/roles";
import { loginThen } from "@/lib/links";
import { AdminApplications } from "@/components/AdminTools";
import { HiddenForStaff } from "@/components/RoleGates";

type App = { id: string; expertise: string; status: string; created_at: string };
const statusLabel: Record<string, string> = { en_attente: "En cours d'examen", approuve: "Acceptée", refuse: "Non retenue" };

// Candidature formateur, enregistrée en base. L'équipe Okours l'examine depuis cette même page.
export default function DevenirFormateur() {
  const { user, profile, loading } = useRole();
  const [mine, setMine] = useState<App[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!user) return;
    getSupabase()?.from("trainer_applications").select("id, expertise, status, created_at").eq("user_id", user.id).order("created_at", { ascending: false })
      .then(({ data }) => setMine((data as App[]) ?? []));
  }, [user, sent]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!user) return;
    const data = new FormData(e.currentTarget);
    const topic = String(data.get("topic") ?? "").trim();
    const bio = String(data.get("bio") ?? "").trim();
    const links = String(data.get("links") ?? "").trim();
    if (!topic) return setError("Indiquez votre domaine d'expertise.");
    if (bio.length < 30) return setError("Présentez votre parcours en quelques phrases (30 caractères minimum).");
    setError(null);
    setBusy(true);
    const { error: insertError } = await getSupabase()!.from("trainer_applications").insert({
      user_id: user.id, expertise: topic, bio: links ? `${bio}\n\nLiens : ${links}` : bio,
    });
    setBusy(false);
    if (insertError) return setError(insertError.message);
    setSent(true);
  }

  const pending = mine.find((a) => a.status === "en_attente");

  return (
    <>
      <header className="pg-hero"><span className="pg-kicker">Okours academy</span><h1>Devenir formateur</h1><p className="pg-lead">Rejoignez l'académie Okours : publiez des cours et accompagnez vos élèves.</p></header>
      <AdminApplications />

      <HiddenForStaff>
        <div className="cr-grid">
          <section className="panel">
            <h2>Comment ça se passe</h2>
            <ol className="tr-steps">
              <li><b>Vous candidatez</b> avec votre domaine et votre parcours.</li>
              <li><b>L'équipe examine</b> votre dossier, en général sous quelques jours.</li>
              <li><b>Vous publiez</b> vos cours depuis votre tableau de bord, avec leçons et vidéos.</li>
            </ol>
            {mine.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <h3>Mes candidatures</h3>
                {mine.map((a) => <p key={a.id} className="row" style={{ marginTop: 8 }}><span style={{ flex: 1 }}>{a.expertise}</span><span className="tag">{statusLabel[a.status] ?? a.status}</span></p>)}
              </div>
            )}
          </section>

          {loading ? <p className="muted">Chargement…</p> : !user ? (
            <section className="panel">
              <h2>Connectez-vous pour candidater</h2>
              <p className="muted" style={{ margin: "10px 0 16px" }}>Votre candidature est rattachée à votre compte, pour suivre sa réponse.</p>
              <div className="row" style={{ flexWrap: "wrap" }}>
                <Link className="btn primary" href={loginThen("/devenir-formateur", true)}>Créer mon compte</Link>
                <Link className="btn" href={loginThen("/devenir-formateur")}>J'ai déjà un compte</Link>
              </div>
            </section>
          ) : profile?.is_trainer ? (
            <section className="panel">
              <h2>Vous êtes formateur Okours ✓</h2>
              <p className="muted" style={{ margin: "10px 0 16px" }}>Publiez vos cours depuis votre tableau de bord.</p>
              <Link className="btn primary" href="/espace-createur/nouveau?type=formation">Ajouter un cours</Link>
            </section>
          ) : sent || pending ? (
            <section className="panel">
              <h2>Candidature reçue</h2>
              <p className="muted" style={{ marginTop: 10 }}>Merci. L'équipe Okours examine votre dossier. Vous verrez la réponse ici et dans votre compte.</p>
            </section>
          ) : (
            <form className="panel cr-form" onSubmit={onSubmit} noValidate>
              <h2>Ma candidature</h2>
              <p className="muted">Candidature au nom de <b>{profile?.full_name}</b> ({user.email}).</p>
              <label>Domaine d'expertise<input name="topic" type="text" className="field" placeholder="Ex. : montage vidéo, e-commerce, marketing…" /></label>
              <label>Parcours et expérience<textarea name="bio" rows={5} className="field" placeholder="Ce que vous avez fait, ce que vous voulez enseigner, à qui." /></label>
              <label>Liens (portfolio, chaîne, réseaux) — facultatif<input name="links" type="text" className="field" placeholder="https://…" /></label>
              {error && <p role="alert" style={{ color: "#c0392b" }}>{error}</p>}
              <div><button className="btn primary" type="submit" disabled={busy}>{busy ? "Envoi…" : "Envoyer ma candidature"}</button></div>
            </form>
          )}
        </div>
      </HiddenForStaff>
    </>
  );
}
