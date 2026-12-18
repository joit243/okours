"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { getSupabase } from "@/lib/supabase";
import { useCan } from "@/lib/roles";
import { formatMoney } from "@/lib/currency";
import { plans, SALES_COMMISSION_RATE } from "@/lib/plans";

/*
 * Contrôles réservés à l'administrateur, intégrés dans les pages normales.
 * Modérateurs : voient l'activité et modèrent les produits. Admins : en plus, rôles, modérateurs,
 * candidatures et suppressions. Les visiteurs et créateurs ne voient aucun de ces blocs.
 * La base vérifie aussi les droits (politiques RLS et fonctions admin).
 */

type Profile = { id: string; full_name: string; role: string; is_trainer: boolean; is_admin: boolean; is_moderator: boolean; is_collaborator?: boolean; is_partner?: boolean; avatar_url?: string | null; city?: string | null; created_at: string; subscription_ends_at?: string | null; is_suspended?: boolean };
type Application = { id: string; user_id: string; expertise: string; bio: string | null; status: string };
type Product = { id: string; title: string; kind: string; price_minor: number; currency: string; published: boolean; owner_id: string };
type Community = { id: string; name: string; description: string | null; owner_id: string };
type Order = { amount_minor: number; commission_minor: number; status: string };

const ROLES = ["visiteur", "createur", "createur_pro", "membre"] as const;
const roleLabel: Record<string, string> = { visiteur: "Visiteur", createur: "Créateur", createur_pro: "Créateur Pro", membre: "Membre" };
const PAID = ["paye", "payé", "completed", "settled"];

function Zone({ title, children, note, badge = "Équipe" }: { title: string; children: ReactNode; note?: string | null; badge?: string }) {
  return (
    <section className="adm-zone" aria-label={title}>
      <div className="adm-zone-head"><span className="adm-badge">{badge}</span><h2>{title}</h2></div>
      {note && <p role="status" className="muted" style={{ marginBottom: 10 }}>{note}</p>}
      {children}
    </section>
  );
}

/** Charge des données seulement pour l'équipe, avec rechargement après chaque action. */
function useAdminData<T>(loader: () => PromiseLike<{ data: unknown; error: { message: string } | null }>, min: "moderateur" | "admin" = "moderateur") {
  const isAdmin = useCan(min);
  const loading = false;
  const [data, setData] = useState<T[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const reload = useCallback(async () => {
    const { data, error } = await loader();
    if (error) setNote(error.message);
    setData((data as T[]) ?? []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (isAdmin) reload(); }, [isAdmin, reload]);
  async function act(fn: () => PromiseLike<{ error: { message: string } | null }>, ok: string) {
    const { error } = await fn();
    setNote(error ? error.message : ok);
    await reload();
  }
  return { isAdmin, loading, data, note, act };
}

const db = () => getSupabase()!;

/** Accueil : chiffres clés de la plateforme. */
export function AdminStats() {
  const isAdmin = useCan("moderateur");
  const [s, setS] = useState<{ users: number; subs: number; mrr: number; pending: number; products: number; published: number; communities: number; sales: number; commission: number } | null>(null);
  useEffect(() => {
    if (!isAdmin) return;
    (async () => {
      const c = db();
      const [p, a, pr, co, o] = await Promise.all([
        c.from("profiles").select("role"),
        c.from("trainer_applications").select("status"),
        c.from("products").select("published"),
        c.from("communities").select("id"),
        c.from("orders").select("amount_minor, commission_minor, status"),
      ]);
      const profiles = (p.data ?? []) as { role: string }[];
      const subs = profiles.filter((x) => x.role !== "visiteur");
      const paid = ((o.data ?? []) as Order[]).filter((x) => PAID.includes(x.status));
      setS({
        users: profiles.length,
        subs: subs.length,
        mrr: subs.reduce((t, x) => t + (plans.find((pl) => pl.id === x.role)?.monthlyPriceUsd ?? 0), 0),
        pending: ((a.data ?? []) as { status: string }[]).filter((x) => x.status === "en_attente").length,
        products: (pr.data ?? []).length,
        published: ((pr.data ?? []) as { published: boolean }[]).filter((x) => x.published).length,
        communities: (co.data ?? []).length,
        sales: paid.length,
        commission: paid.reduce((t, x) => t + x.commission_minor, 0),
      });
    })();
  }, [isAdmin]);
  if (!isAdmin || !s) return null;
  return (
    <Zone title="Tableau de bord de la plateforme">
      <div className="adm-stats">
        <div className="adm-stat"><span>Utilisateurs</span><strong>{s.users}</strong></div>
        <div className="adm-stat"><span>Abonnés</span><strong>{s.subs}</strong></div>
        <div className="adm-stat"><span>Abonnements / mois (estimation)</span><strong>{formatMoney(s.mrr, "USD")}</strong></div>
        <div className="adm-stat"><span>Candidatures en attente</span><strong>{s.pending}</strong></div>
        <div className="adm-stat"><span>Produits publiés</span><strong>{s.published} / {s.products}</strong></div>
        <div className="adm-stat"><span>Communautés</span><strong>{s.communities}</strong></div>
        <div className="adm-stat"><span>Ventes payées</span><strong>{s.sales}</strong></div>
        <div className="adm-stat"><span>Commission ({SALES_COMMISSION_RATE * 100} %)</span><strong>{s.commission.toLocaleString("fr-FR")}</strong></div>
      </div>
    </Zone>
  );
}

/** Réseau : utilisateurs, abonnements et rôles d'équipe (formateurs, collaborateurs, partenaires, modérateurs, admins). */
const FLAGS: { id: string; label: string; key: keyof Profile }[] = [
  { id: "admin", label: "Admin", key: "is_admin" },
  { id: "moderateur", label: "Modérateur", key: "is_moderator" },
  { id: "formateur", label: "Formateur", key: "is_trainer" },
  { id: "collaborateur", label: "Collaborateur", key: "is_collaborator" },
  { id: "partenaire", label: "Partenaire", key: "is_partner" },
];

type Act = (fn: () => PromiseLike<{ error: { message: string } | null }>, ok: string) => Promise<void>;

/** Fin d'abonnement, prolongation, suspension et suppression d'un compte. */
function PersonAccess({ p, act }: { p: Profile; act: Act }) {
  const ends = p.subscription_ends_at ? new Date(p.subscription_ends_at) : null;
  const active = p.role !== "visiteur" && ends !== null && ends > new Date();
  const [date, setDate] = useState(ends ? ends.toISOString().slice(0, 10) : "");
  const plus30 = () => {
    const base = ends && ends > new Date() ? ends : new Date();
    return new Date(base.getTime() + 30 * 86400000).toISOString();
  };
  return (
    <div className="adm-access">
      {p.role !== "visiteur" && (
        <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
          <span className={active ? "tag" : "role-warn"}>{active ? `Actif jusqu'au ${ends!.toLocaleDateString("fr-FR")}` : ends ? `Expiré le ${ends.toLocaleDateString("fr-FR")}` : "Sans date de fin"}</span>
          <input className="field adm-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label={`Fin d'abonnement de ${p.full_name}`} />
          <button className="btn" disabled={!date} onClick={() => act(() => db().rpc("admin_set_subscription_end", { target: p.id, ends_at: new Date(`${date}T23:59:59`).toISOString() }), "Date de fin modifiée.")}>Changer la date</button>
          <button className="btn" onClick={() => act(() => db().rpc("admin_set_subscription_end", { target: p.id, ends_at: plus30() }), "30 jours ajoutés.")}>+30 jours</button>
          {active && <button className="btn" onClick={() => act(() => db().rpc("admin_set_subscription_end", { target: p.id, ends_at: new Date().toISOString() }), "Abonnement arrêté.")}>Arrêter</button>}
        </div>
      )}
      {!p.is_admin && (
        <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
          {p.is_suspended && <span className="role-warn">Suspendu</span>}
          <button className={p.is_suspended ? "btn primary" : "btn"} onClick={() => act(() => db().rpc("admin_set_suspended", { target: p.id, value: !p.is_suspended }), p.is_suspended ? "Accès rétabli." : "Accès révoqué.")}>
            {p.is_suspended ? "Rétablir l'accès" : "Révoquer l'accès"}
          </button>
          <DeleteButton label="Supprimer le compte" onConfirm={() => act(() => db().rpc("admin_delete_user", { target: p.id }), "Compte supprimé.")} />
        </div>
      )}
    </div>
  );
}

export function AdminUsers({ preset = "tous", title = "Utilisateurs, abonnements et équipe" }: { preset?: string; title?: string } = {}) {
  const { isAdmin, data, note, act } = useAdminData<Profile>(() =>
    db().from("profiles").select("*").order("created_at", { ascending: false }));
  const canEdit = useCan("admin");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState(preset);
  const [stores, setStores] = useState<Record<string, { name: string; slug: string; status: string }>>({});
  useEffect(() => {
    if (!isAdmin) return;
    db().from("stores").select("owner_id, name, slug, status").then(({ data: d }) => {
      const m: Record<string, { name: string; slug: string; status: string }> = {};
      for (const r of (d ?? []) as { owner_id: string; name: string; slug: string; status: string }[]) m[r.owner_id] = r;
      setStores(m);
    });
  }, [isAdmin]);
  if (!isAdmin) return null;
  const list = data.filter((p) =>
    (q.trim() === "" || p.full_name.toLowerCase().includes(q.trim().toLowerCase())) &&
    (filter === "tous" || (filter === "abonnes" ? p.role !== "visiteur" : filter === "suspendus" ? Boolean(p.is_suspended) : Boolean(p[FLAGS.find((f) => f.id === filter)!.key]))));
  return (
    <Zone title={title} note={note} badge={canEdit ? "Admin" : "Équipe"}>
      <div className="ck-filters" style={{ marginBottom: 12 }}>
        <input className="field ck-search" type="search" placeholder="Rechercher une personne…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher une personne" />
        <select className="field" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filtrer">
          <option value="tous">Tout le monde ({data.length})</option>
          <option value="abonnes">Créateurs abonnés ({data.filter((p) => p.role !== "visiteur").length})</option>
          {FLAGS.map((f) => <option key={f.id} value={f.id}>{f.label}s ({data.filter((p) => Boolean(p[f.key])).length})</option>)}
          <option value="suspendus">Comptes suspendus ({data.filter((p) => p.is_suspended).length})</option>
        </select>
      </div>
      {canEdit && <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>Pour ajouter un formateur, un collaborateur ou un partenaire : la personne crée son compte, puis vous cliquez sur le rôle à lui donner.</p>}
      <div className="adm-people">
        {list.length === 0 && <div className="empty">Personne ne correspond.</div>}
        {list.map((p) => (
          <article className="adm-person" key={p.id}>
            <div className="row" style={{ gap: 10 }}>
              {p.avatar_url ? <img className="adm-ava" src={p.avatar_url} alt="" /> : <span className="ck-avatar">{p.full_name.split(" ").map((w) => w[0]).join("").slice(0, 2)}</span>}
              <div style={{ flex: 1, minWidth: 0 }}>
                <b>{p.full_name}</b>
                <p className="muted" style={{ fontSize: 12.5 }}>Inscrit le {new Date(p.created_at).toLocaleDateString("fr-FR")}{p.city ? ` · ${p.city}` : ""}</p>
                {stores[p.id] && <p style={{ fontSize: 12.5 }}>Boutique : <a className="ok-link" style={{ margin: 0 }} href={`/boutique/${stores[p.id].slug}`}>{stores[p.id].name}</a>{stores[p.id].status === "fermee" ? " (fermée)" : ""}</p>}
              </div>
              {canEdit ? (
                <select className="field" value={p.role} aria-label={`Abonnement de ${p.full_name}`}
                  onChange={(e) => act(() => db().rpc("admin_set_role", { target: p.id, new_role: e.target.value }), "Abonnement mis à jour.")}>
                  {ROLES.map((r) => <option key={r} value={r}>{roleLabel[r]}</option>)}
                </select>
              ) : <span className="tag">{roleLabel[p.role] ?? p.role}</span>}
            </div>
            {canEdit && <PersonAccess p={p} act={act} />}
            <div className="adm-flags">
              {FLAGS.map((f) => {
                const on = Boolean(p[f.key]);
                return canEdit ? (
                  <button key={f.id} className={on ? "adm-flag on" : "adm-flag"} aria-pressed={on}
                    onClick={() => act(() => db().rpc("admin_set_flag", { target: p.id, flag: f.id, value: !on }), `${f.label} : ${on ? "retiré" : "ajouté"} pour ${p.full_name}.`)}>
                    {on ? "✓ " : "+ "}{f.label}
                  </button>
                ) : on ? <span key={f.id} className="tag">{f.label}</span> : null;
              })}
            </div>
          </article>
        ))}
      </div>
    </Zone>
  );
}

/** Réseau : demandes d'abonnement à activer (en attendant le paiement Chariow). */
export function AdminSubscriptions() {
  const { isAdmin, data, note, act } = useAdminData<{ id: string; plan: string; status: string; created_at: string; profiles: { full_name: string } | null }>(() =>
    db().from("subscription_requests").select("id, plan, status, created_at, profiles(full_name)").eq("status", "en_attente").order("created_at", { ascending: true }));
  const canEdit = useCan("admin");
  if (!isAdmin) return null;
  return (
    <Zone title="Demandes d'abonnement" note={note} badge={canEdit ? "Admin" : "Équipe"}>
      {data.length === 0 ? <div className="empty">Aucune demande en attente.</div> : (
        <div className="adm-table">
          <div className="adm-row adm-head"><span>Personne</span><span>Formule</span><span>Demandé le</span><span>Action</span></div>
          {data.map((r) => (
            <div className="adm-row" key={r.id}>
              <span><b>{r.profiles?.full_name ?? "—"}</b></span>
              <span>{roleLabel[r.plan] ?? r.plan}</span>
              <span className="muted">{new Date(r.created_at).toLocaleDateString("fr-FR")}</span>
              <span className="row" style={{ gap: 6 }}>
                {canEdit ? (
                  <>
                    <button className="btn primary" onClick={() => act(() => db().rpc("admin_review_subscription", { request: r.id, approve: true }), "Abonnement activé.")}>Activer</button>
                    <button className="btn" onClick={() => act(() => db().rpc("admin_review_subscription", { request: r.id, approve: false }), "Demande refusée.")}>Refuser</button>
                  </>
                ) : <span className="muted">En attente</span>}
              </span>
            </div>
          ))}
        </div>
      )}
    </Zone>
  );
}

/** Devenir formateur : validation des candidatures. */
export function AdminApplications() {
  const { isAdmin, data, note, act } = useAdminData<Application & { profiles: { full_name: string } | null }>(() =>
    db().from("trainer_applications").select("id, user_id, expertise, bio, status, profiles(full_name)").order("created_at", { ascending: false }));
  const canDecide = useCan("admin");
  if (!isAdmin) return null;
  return (
    <Zone title="Candidatures formateur" note={note}>
      {data.length === 0 ? <div className="empty">Aucune candidature pour le moment.</div> : (
        <div className="grid">
          {data.map((a) => (
            <article className="card" key={a.id}>
              <div className="row"><h3>{a.profiles?.full_name ?? "Candidat"}</h3><span className="spacer" /><span className="tag">{a.status.replace("_", " ")}</span></div>
              <p><b>Expertise :</b> {a.expertise}</p>
              {a.bio && <p className="muted">{a.bio}</p>}
              {a.status === "en_attente" && canDecide && (
                <div className="row">
                  <button className="btn primary" onClick={() => act(() => db().rpc("admin_review_application", { application: a.id, decision: "approuve" }), "Candidature approuvée.")}>Approuver</button>
                  <button className="btn" onClick={() => act(() => db().rpc("admin_review_application", { application: a.id, decision: "refuse" }), "Candidature refusée.")}>Refuser</button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </Zone>
  );
}

/** Bouton de suppression en deux temps (confirmation). */
function DeleteButton({ label = "Supprimer", onConfirm }: { label?: string; onConfirm: () => void }) {
  const [sure, setSure] = useState(false);
  return sure ? (
    <span className="row" style={{ gap: 6 }}>
      <button className="btn danger" onClick={() => { setSure(false); onConfirm(); }}>Confirmer</button>
      <button className="btn" onClick={() => setSure(false)}>Annuler</button>
    </span>
  ) : <button className="btn" onClick={() => setSure(true)}>{label}</button>;
}

/** Boutique (produits) et Cours (cours) : publier, modifier, supprimer. */
export function AdminProducts({ scope = "produits" }: { scope?: "produits" | "cours" }) {
  const { isAdmin, data, note, act } = useAdminData<Product & { chariow_product_id: string | null; profiles: { full_name: string } | null }>(() => {
    const q = db().from("products").select("id, title, kind, price_minor, currency, published, owner_id, chariow_product_id, profiles(full_name)").order("created_at", { ascending: false });
    return scope === "cours" ? q.eq("kind", "course") : q.neq("kind", "course");
  });
  const canDelete = useCan("admin");
  const [editing, setEditing] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [chariowId, setChariowId] = useState("");
  if (!isAdmin) return null;
  const what = scope === "cours" ? "cours" : "produits";
  return (
    <Zone title={`Gestion des ${what}`} note={note}>
      {canDelete && <p className="muted" style={{ fontSize: 13, marginBottom: 10 }}>Pour ajouter un {scope === "cours" ? "cours" : "produit"} vous-même : <a className="ok-link" style={{ margin: 0 }} href={scope === "cours" ? "/espace-createur/nouveau?type=formation" : "/espace-createur/nouveau?type=produit"}>tableau de bord →</a></p>}
      {data.length === 0 ? <div className="empty">Aucun {scope === "cours" ? "cours" : "produit"} enregistré pour le moment.</div> : (
        <div className="adm-table">
          <div className="adm-row adm-head"><span>{scope === "cours" ? "Cours" : "Produit"}</span><span>Créateur</span><span>Prix</span><span>Actions</span></div>
          {data.map((p) => (
            <div className="adm-row" key={p.id}>
              {editing === p.id ? (
                <span style={{ display: "grid", gap: 6 }}>
                  <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Titre" />
                  {canDelete && <input className="field" value={chariowId} onChange={(e) => setChariowId(e.target.value)} placeholder="Produit Chariow (prd_… ou slug)" aria-label="Identifiant du produit Chariow" />}
                </span>
              ) : <span><b>{p.title}</b> <span className="muted">· {p.kind}</span><br /><span className="muted" style={{ fontSize: 12 }}>{p.chariow_product_id ? `Paiement Chariow : ${p.chariow_product_id}` : "Pas encore relié à Chariow"}</span></span>}
              <span>{p.profiles?.full_name ?? "—"}</span>
              {editing === p.id ? (
                <span><input className="field price-input" type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} aria-label="Prix" /></span>
              ) : <span>{p.price_minor.toLocaleString("fr-FR")} {p.currency}</span>}
              <span className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                {editing === p.id ? (
                  <>
                    <button className="btn primary" onClick={() => {
                      const n = Number(price);
                      if (!title.trim() || !Number.isInteger(n) || n < 0) return;
                      setEditing(null);
                      const link = chariowId.trim();
                      act(async () => {
                        const r = await db().from("products").update({ title: title.trim(), price_minor: n }).eq("id", p.id);
                        if (r.error || !canDelete || link === (p.chariow_product_id ?? "")) return r;
                        return db().rpc("admin_set_chariow_product", { target: p.id, chariow_id: link });
                      }, "Modifications enregistrées.");
                    }}>Enregistrer</button>
                    <button className="btn" onClick={() => setEditing(null)}>Annuler</button>
                  </>
                ) : (
                  <>
                    <button className={p.published ? "btn on" : "btn"} onClick={() => act(() => db().from("products").update({ published: !p.published }).eq("id", p.id), p.published ? "Retiré de la vente." : "Publié.")}>
                      {p.published ? "Publié · retirer" : "Publier"}
                    </button>
                    <button className="btn" onClick={() => { setEditing(p.id); setTitle(p.title); setPrice(String(p.price_minor)); setChariowId(p.chariow_product_id ?? ""); }}>Modifier</button>
                    {canDelete && <DeleteButton onConfirm={() => act(() => db().from("products").delete().eq("id", p.id), "Supprimé.")} />}
                  </>
                )}
              </span>
            </div>
          ))}
        </div>
      )}
    </Zone>
  );
}

/** Boutique : toutes les boutiques des créateurs. */
export function AdminStores() {
  type Row = { id: string; owner_id: string; name: string; slug: string; status: string; created_at: string; profiles: { full_name: string } | null };
  const { isAdmin, data, note, act } = useAdminData<Row>(() =>
    db().from("stores").select("id, owner_id, name, slug, status, created_at, profiles(full_name)").order("created_at", { ascending: false }), "admin");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState("toutes");
  useEffect(() => {
    if (!isAdmin) return;
    db().from("products").select("owner_id").then(({ data: d }) => {
      const m: Record<string, number> = {};
      for (const r of (d ?? []) as { owner_id: string }[]) m[r.owner_id] = (m[r.owner_id] ?? 0) + 1;
      setCounts(m);
    });
  }, [isAdmin, data.length]);
  if (!isAdmin) return null;
  const open = data.filter((b) => b.status !== "fermee").length;
  const list = data.filter((b) => filter === "toutes" || (filter === "fermees" ? b.status === "fermee" : b.status !== "fermee"));
  return (
    <Zone title={`Toutes les boutiques (${data.length})`} note={note} badge="Admin">
      <div className="ck-filters" style={{ marginBottom: 12 }}>
        <select className="field" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filtrer les boutiques">
          <option value="toutes">Toutes ({data.length})</option>
          <option value="ouvertes">Ouvertes ({open})</option>
          <option value="fermees">Fermées ({data.length - open})</option>
        </select>
      </div>
      {list.length === 0 ? <div className="empty">Aucune boutique {filter === "toutes" ? "créée pour le moment" : "dans cette catégorie"}.</div> : (
        <div className="adm-table">
          <div className="adm-row adm-head"><span>Boutique</span><span>Propriétaire</span><span>État</span><span>Actions</span></div>
          {list.map((b) => (
            <div className="adm-row" key={b.id}>
              <span><b>{b.name}</b><br /><span className="muted" style={{ fontSize: 12 }}>/boutique/{b.slug} · {counts[b.owner_id] ?? 0} produit(s) · créée le {new Date(b.created_at).toLocaleDateString("fr-FR")}</span></span>
              <span>{b.profiles?.full_name ?? "—"}</span>
              <span>{b.status === "fermee" ? <span className="role-warn">Fermée</span> : <span className="tag">Ouverte</span>}</span>
              <span className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                <a className="btn" href={`/boutique/${b.slug}`}>Voir</a>
                {b.status === "fermee"
                  ? <button className="btn primary" onClick={() => act(() => db().from("stores").update({ status: "ouverte" }).eq("id", b.id), "Boutique rouverte.")}>Rouvrir</button>
                  : <button className="btn" onClick={() => act(() => db().from("stores").update({ status: "fermee" }).eq("id", b.id), "Boutique fermée : elle n'est plus visible du public.")}>Fermer</button>}
                <DeleteButton label="Supprimer" onConfirm={() => act(() => db().from("stores").delete().eq("id", b.id), "Boutique supprimée.")} />
              </span>
            </div>
          ))}
        </div>
      )}
    </Zone>
  );
}

/** Paiements Chariow : abonnements et achats, avec leur état. */
export function AdminPayments() {
  type Row = { id: string; kind: string; plan: string | null; status: string; amount: number | null; currency: string | null; created_at: string; profiles: { full_name: string } | null; products: { title: string } | null };
  const { isAdmin, data, note } = useAdminData<Row>(() =>
    db().from("payments").select("id, kind, plan, status, amount, currency, created_at, profiles(full_name), products(title)").order("created_at", { ascending: false }).limit(100));
  if (!isAdmin) return null;
  const label: Record<string, string> = { payee: "Payé", en_attente: "En attente", echouee: "Échoué", abandonnee: "Abandonné" };
  return (
    <Zone title="Paiements Chariow" note={note}>
      {data.length === 0 ? <div className="empty">Aucun paiement pour le moment.</div> : (
        <div className="adm-table">
          <div className="adm-row adm-head"><span>Personne</span><span>Objet</span><span>Montant</span><span>État</span></div>
          {data.map((r) => (
            <div className="adm-row" key={r.id}>
              <span><b>{r.profiles?.full_name ?? "—"}</b><br /><span className="muted" style={{ fontSize: 12 }}>{new Date(r.created_at).toLocaleString("fr-FR")}</span></span>
              <span>{r.kind === "abonnement" ? `Abonnement ${roleLabel[r.plan ?? ""] ?? ""}` : r.products?.title ?? "Produit"}</span>
              <span>{r.amount != null && r.currency ? formatMoney(Number(r.amount), r.currency) : "—"}</span>
              <span>{r.status === "payee" ? <span className="tag">Payé</span> : <span className={r.status === "en_attente" ? "muted" : "role-warn"}>{label[r.status] ?? r.status}</span>}</span>
            </div>
          ))}
        </div>
      )}
    </Zone>
  );
}

/** Communautés : renommer, supprimer. */
export function AdminCommunities() {
  const { isAdmin, data, note, act } = useAdminData<Community & { profiles: { full_name: string } | null }>(() =>
    db().from("communities").select("id, name, description, owner_id, profiles(full_name)").order("created_at", { ascending: false }), "admin");
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  if (!isAdmin) return null;
  return (
    <Zone title="Gestion des communautés" note={note} badge="Admin">
      {data.length === 0 ? <div className="empty">Aucune communauté en base pour le moment.</div> : (
        <div className="adm-table">
          <div className="adm-row adm-head"><span>Communauté</span><span>Propriétaire</span><span>Description</span><span>Actions</span></div>
          {data.map((c) => (
            <div className="adm-row" key={c.id}>
              {editing === c.id ? <span><input className="field" value={name} onChange={(e) => setName(e.target.value)} aria-label="Nom" /></span> : <span><b>{c.name}</b></span>}
              <span>{c.profiles?.full_name ?? "—"}</span>
              <span className="muted">{c.description || "—"}</span>
              <span className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                {editing === c.id ? (
                  <>
                    <button className="btn primary" onClick={() => { if (!name.trim()) return; setEditing(null); act(() => db().from("communities").update({ name: name.trim() }).eq("id", c.id), "Communauté renommée."); }}>Enregistrer</button>
                    <button className="btn" onClick={() => setEditing(null)}>Annuler</button>
                  </>
                ) : (
                  <>
                    <button className="btn" onClick={() => { setEditing(c.id); setName(c.name); }}>Renommer</button>
                    <DeleteButton onConfirm={() => act(() => db().from("communities").delete().eq("id", c.id), "Communauté supprimée.")} />
                  </>
                )}
              </span>
            </div>
          ))}
        </div>
      )}
    </Zone>
  );
}

type Activity = { when: string; who: string; what: string; kind: string };

/** Accueil (équipe) : qui a créé un compte, pris un abonnement, ajouté un produit, acheté ou suivi un cours. */
export function StaffActivity() {
  const ok = useCan("moderateur");
  const [items, setItems] = useState<Activity[] | null>(null);
  useEffect(() => {
    if (!ok) return;
    (async () => {
      const c = db();
      const [p, pr, o] = await Promise.all([
        c.from("profiles").select("full_name, role, created_at").order("created_at", { ascending: false }).limit(20),
        c.from("products").select("title, kind, created_at, profiles(full_name)").order("created_at", { ascending: false }).limit(20),
        c.from("orders").select("amount_minor, status, created_at, buyer:profiles(full_name), products(title, kind, currency)").order("created_at", { ascending: false }).limit(20),
      ]);
      const list: Activity[] = [];
      for (const x of (p.data ?? []) as { full_name: string; role: string; created_at: string }[]) {
        list.push({ when: x.created_at, who: x.full_name, kind: "Compte", what: "a créé son compte" });
        if (x.role !== "visiteur") list.push({ when: x.created_at, who: x.full_name, kind: "Abonnement", what: `abonnement ${roleLabel[x.role] ?? x.role}` });
      }
      for (const x of (pr.data ?? []) as unknown as { title: string; kind: string; created_at: string; profiles: { full_name: string } | null }[])
        list.push({ when: x.created_at, who: x.profiles?.full_name ?? "—", kind: "Produit", what: `a ajouté « ${x.title} »` });
      for (const x of (o.data ?? []) as unknown as { amount_minor: number; status: string; created_at: string; buyer: { full_name: string } | null; products: { title: string; kind: string; currency: string } | null }[])
        list.push({
          when: x.created_at, who: x.buyer?.full_name ?? "—", kind: x.products?.kind === "course" ? "Cours suivi" : "Achat",
          what: `${x.products?.kind === "course" ? "suit" : "a acheté"} « ${x.products?.title ?? "?"} » · ${x.amount_minor.toLocaleString("fr-FR")} ${x.products?.currency ?? ""} · ${x.status}`,
        });
      list.sort((a, b) => b.when.localeCompare(a.when));
      setItems(list.slice(0, 30));
    })();
  }, [ok]);
  if (!ok || !items) return null;
  return (
    <Zone title="Activité récente de la plateforme">
      {items.length === 0 ? <div className="empty">Aucune activité pour le moment.</div> : (
        <div className="adm-table">
          <div className="adm-row adm-head"><span>Qui</span><span>Quoi</span><span>Type</span><span>Quand</span></div>
          {items.map((a, i) => (
            <div className="adm-row" key={i}>
              <span><b>{a.who}</b></span>
              <span>{a.what}</span>
              <span><span className="tag">{a.kind}</span></span>
              <span className="muted">{new Date(a.when).toLocaleDateString("fr-FR")}</span>
            </div>
          ))}
        </div>
      )}
    </Zone>
  );
}
