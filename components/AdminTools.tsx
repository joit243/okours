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

type Profile = { id: string; full_name: string; role: string; is_trainer: boolean; is_admin: boolean; is_moderator: boolean; created_at: string };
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

/** Réseau : utilisateurs et abonnements. */
export function AdminUsers() {
  const { isAdmin, data, note, act } = useAdminData<Profile>(() =>
    db().from("profiles").select("id, full_name, role, is_trainer, is_admin, is_moderator, created_at").order("created_at", { ascending: false }));
  const canEdit = useCan("admin");
  if (!isAdmin) return null;
  return (
    <Zone title="Utilisateurs et abonnements" note={note}>
      <div className="adm-table">
        <div className="adm-row adm-head"><span>Nom</span><span>Abonnement</span><span>Statut</span><span>Inscrit le</span></div>
        {data.map((p) => (
          <div className="adm-row" key={p.id}>
            <span><b>{p.full_name}</b></span>
            <span>
              {canEdit ? (
                <select className="field" value={p.role} aria-label={`Abonnement de ${p.full_name}`}
                  onChange={(e) => act(() => db().rpc("admin_set_role", { target: p.id, new_role: e.target.value }), "Abonnement mis à jour.")}>
                  {ROLES.map((r) => <option key={r} value={r}>{roleLabel[r]}</option>)}
                </select>
              ) : roleLabel[p.role] ?? p.role}
            </span>
            <span className="tags">
              {p.is_admin && <span className="tag">Admin</span>}
              {p.is_moderator && <span className="tag">Modérateur</span>}
              {p.is_trainer && <span className="tag">Formateur</span>}
              {canEdit && !p.is_admin && (
                <button className="btn" onClick={() => act(() => db().rpc("admin_set_moderator", { target: p.id, value: !p.is_moderator }), p.is_moderator ? "Modérateur retiré." : "Modérateur nommé.")}>
                  {p.is_moderator ? "Retirer modérateur" : "Nommer modérateur"}
                </button>
              )}
            </span>
            <span className="muted">{new Date(p.created_at).toLocaleDateString("fr-FR")}</span>
          </div>
        ))}
      </div>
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

/** Boutique : modération de tous les produits, brouillons compris. */
export function AdminProducts() {
  const { isAdmin, data, note, act } = useAdminData<Product & { profiles: { full_name: string } | null }>(() =>
    db().from("products").select("id, title, kind, price_minor, currency, published, owner_id, profiles(full_name)").order("created_at", { ascending: false }));
  if (!isAdmin) return null;
  return (
    <Zone title="Modération des produits" note={note}>
      {data.length === 0 ? <div className="empty">Aucun produit pour le moment.</div> : (
        <div className="adm-table">
          <div className="adm-row adm-head"><span>Produit</span><span>Créateur</span><span>Prix</span><span>Statut</span></div>
          {data.map((p) => (
            <div className="adm-row" key={p.id}>
              <span><b>{p.title}</b> <span className="muted">· {p.kind}</span></span>
              <span>{p.profiles?.full_name ?? "—"}</span>
              <span>{p.price_minor.toLocaleString("fr-FR")} {p.currency}</span>
              <span>
                <button className={p.published ? "btn on" : "btn"} onClick={() => act(() => db().from("products").update({ published: !p.published }).eq("id", p.id), p.published ? "Produit retiré." : "Produit publié.")}>
                  {p.published ? "Publié · retirer" : "Brouillon · publier"}
                </button>
              </span>
            </div>
          ))}
        </div>
      )}
    </Zone>
  );
}

/** Communautés : suppression avec confirmation. */
export function AdminCommunities() {
  const { isAdmin, data, note, act } = useAdminData<Community & { profiles: { full_name: string } | null }>(() =>
    db().from("communities").select("id, name, description, owner_id, profiles(full_name)").order("created_at", { ascending: false }), "admin");
  const [pending, setPending] = useState<string | null>(null);
  if (!isAdmin) return null;
  return (
    <Zone title="Gestion des communautés" note={note} badge="Admin">
      {data.length === 0 ? <div className="empty">Aucune communauté en base pour le moment.</div> : (
        <div className="adm-table">
          <div className="adm-row adm-head"><span>Communauté</span><span>Propriétaire</span><span>Description</span><span>Action</span></div>
          {data.map((c) => (
            <div className="adm-row" key={c.id}>
              <span><b>{c.name}</b></span>
              <span>{c.profiles?.full_name ?? "—"}</span>
              <span className="muted">{c.description || "—"}</span>
              <span className="row" style={{ gap: 6 }}>
                {pending === c.id ? (
                  <>
                    <button className="btn primary" onClick={() => { setPending(null); act(() => db().from("communities").delete().eq("id", c.id), "Communauté supprimée."); }}>Confirmer</button>
                    <button className="btn" onClick={() => setPending(null)}>Annuler</button>
                  </>
                ) : <button className="btn" onClick={() => setPending(c.id)}>Supprimer</button>}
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
