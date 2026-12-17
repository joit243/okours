"use client";

import Link from "next/link";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { getSupabase } from "@/lib/supabase";
import { isSubscriptionActive, useRole, viewLabel } from "@/lib/roles";
import { plans } from "@/lib/plans";

type Request = { id: string; plan: string; status: string; created_at: string };
const planName = (id: string) => plans.find((p) => p.id === id)?.name ?? id;
const statusLabel: Record<string, string> = { en_attente: "En attente d'activation", active: "Actif", refusee: "Refusée", annulee: "Annulée" };

// Mon compte : informations, photo, rôles, abonnement.
export default function Compte() {
  const { user, profile, loading, actual, refresh } = useRole();
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [requests, setRequests] = useState<Request[]>([]);

  useEffect(() => { if (!loading && !user) router.replace("/connexion?suite=%2Fcompte"); }, [loading, user, router]);
  useEffect(() => {
    if (!user) return;
    getSupabase()?.from("subscription_requests").select("id, plan, status, created_at").eq("user_id", user.id).order("created_at", { ascending: false })
      .then(({ data }) => setRequests((data as Request[]) ?? []));
  }, [user]);

  if (loading || !user || !profile) return <p className="muted">Chargement…</p>;

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const full_name = String(f.get("full_name") ?? "").trim();
    if (!full_name) return setMsg("Le nom ne peut pas être vide.");
    const country = String(f.get("country_code") ?? "").trim().toUpperCase();
    setBusy(true);
    const { error } = await getSupabase()!.from("profiles").update({
      full_name, city: String(f.get("city") ?? "").trim() || null, bio: String(f.get("bio") ?? "").trim() || null,
      country_code: /^[A-Z]{2}$/.test(country) ? country : null,
    }).eq("id", user!.id);
    setBusy(false);
    setMsg(error ? error.message : "Informations enregistrées.");
    if (!error) refresh();
  }

  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return setMsg("Choisissez une image JPG, PNG ou WebP.");
    if (file.size > 2 * 1024 * 1024) return setMsg("L'image doit faire moins de 2 Mo.");
    setBusy(true);
    const c = getSupabase()!;
    const path = `${user!.id}/avatar-${Date.now()}.${file.type.split("/")[1]}`;
    const { error } = await c.storage.from("avatars").upload(path, file, { upsert: true, contentType: file.type });
    if (error) { setBusy(false); return setMsg(error.message); }
    const url = c.storage.from("avatars").getPublicUrl(path).data.publicUrl;
    const { error: e2 } = await c.from("profiles").update({ avatar_url: url }).eq("id", user!.id);
    setBusy(false);
    setMsg(e2 ? e2.message : "Photo mise à jour.");
    if (!e2) refresh();
  }

  async function cancel(id: string) {
    const { error } = await getSupabase()!.from("subscription_requests").update({ status: "annulee" }).eq("id", id);
    if (error) return setMsg(error.message);
    setRequests(requests.map((r) => (r.id === id ? { ...r, status: "annulee" } : r)));
  }

  async function signOut() {
    await getSupabase()?.auth.signOut();
    router.replace("/");
  }

  const roles = [
    planName(profile.role),
    profile.is_admin && "Administrateur",
    profile.is_moderator && "Modérateur",
    profile.is_trainer && "Formateur",
    profile.is_collaborator && "Collaborateur",
    profile.is_partner && "Partenaire",
  ].filter(Boolean) as string[];
  const pending = requests.find((r) => r.status === "en_attente");
  const initials = profile.full_name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <>
      <section className="acc-head">
        <label className="acc-avatar" title="Changer la photo">
          {profile.avatar_url ? <img src={profile.avatar_url} alt="" /> : <span>{initials}</span>}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} disabled={busy} hidden />
          <em>Changer</em>
        </label>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1>{profile.full_name}</h1>
          <p className="muted">{user.email}</p>
          <div className="tags" style={{ marginTop: 10 }}>{roles.map((r) => <span className="tag" key={r}>{r}</span>)}</div>
        </div>
        <button className="btn" onClick={signOut}>Se déconnecter</button>
      </section>

      {msg && <p role="status" className="acc-msg">{msg}</p>}

      <div className="acc-grid">
        <form className="panel acc-form" onSubmit={save}>
          <h2>Mes informations</h2>
          <label>Nom complet<input name="full_name" className="field" defaultValue={profile.full_name} /></label>
          <div className="acc-two">
            <label>Ville<input name="city" className="field" defaultValue={profile.city ?? ""} /></label>
            <label>Pays (code à 2 lettres)<input name="country_code" className="field" maxLength={2} placeholder="CD, SN, CI, FR…" defaultValue={profile.country_code ?? ""} /></label>
          </div>
          <label>Présentation<textarea name="bio" rows={4} className="field" defaultValue={profile.bio ?? ""} placeholder="Ce que vous faites, ce que vous proposez…" /></label>
          <div><button className="btn primary" type="submit" disabled={busy}>Enregistrer</button></div>
        </form>

        <div className="acc-side">
          <section className="panel">
            <h2>Mon abonnement</h2>
            <p className="price" style={{ margin: "8px 0" }}>{planName(profile.role)}</p>
            {profile.is_suspended && <p className="role-warn" style={{ marginBottom: 8 }}>Votre compte est suspendu. Contactez l'équipe Okours.</p>}
            {profile.role !== "visiteur" && profile.subscription_ends_at && (
              <p className="muted" style={{ marginBottom: 8 }}>
                {isSubscriptionActive(profile)
                  ? `Actif jusqu'au ${new Date(profile.subscription_ends_at).toLocaleDateString("fr-FR")}`
                  : `Expiré depuis le ${new Date(profile.subscription_ends_at).toLocaleDateString("fr-FR")} : vos espaces abonnés sont fermés.`}
              </p>
            )}
            {pending ? (
              <>
                <p className="muted">Demande « {planName(pending.plan)} » : {statusLabel.en_attente.toLowerCase()}.</p>
                <button className="btn" style={{ marginTop: 10 }} onClick={() => cancel(pending.id)}>Annuler la demande</button>
              </>
            ) : (
              <div className="row" style={{ flexWrap: "wrap", marginTop: 6 }}>
                {profile.role !== "visiteur" && <Link href={`/abonnement?plan=${profile.role}`} className="btn primary">Renouveler (+30 jours)</Link>}
                <Link href="/tarifs" className={profile.role === "visiteur" ? "btn primary" : "btn"}>{profile.role === "visiteur" ? "Prendre un abonnement" : "Changer de formule"}</Link>
              </div>
            )}
          </section>
          <section className="panel acc-links">
            <h2>Raccourcis</h2>
            {(actual === "admin" || actual === "moderateur") && <Link href="/gestion" className="btn primary" style={{ justifySelf: "start" }}>Gestion de la plateforme →</Link>}
            {actual !== "visiteur" && <Link href="/espace-createur">Mon tableau de bord →</Link>}
            {actual !== "visiteur" && <Link href="/espace-createur#boutique">Ma boutique →</Link>}
            {actual !== "visiteur" && <Link href="/communautes#espace">Mes communautés →</Link>}
            {!profile.is_trainer && <Link href="/devenir-formateur">Candidater comme formateur →</Link>}
            <Link href="/cours">Explorer les cours →</Link>
            {(actual === "admin" || actual === "moderateur") && <Link href="/gestion#createurs">Gérer les créateurs et formateurs ({viewLabel[actual]}) →</Link>}
          </section>
        </div>
      </div>
    </>
  );
}
