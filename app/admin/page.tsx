"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { useIsAdmin } from "@/lib/admin";
import { formatMoney } from "@/lib/currency";
import { plans, SALES_COMMISSION_RATE } from "@/lib/plans";

type Profile = { id: string; full_name: string; role: string; is_trainer: boolean; is_admin: boolean; created_at: string };
type Application = { id: string; user_id: string; expertise: string; bio: string | null; status: string; created_at: string };
type Product = { id: string; title: string; kind: string; price_minor: number; currency: string; published: boolean; owner_id: string };
type Community = { id: string; name: string; description: string | null; owner_id: string };
type Order = { id: string; amount_minor: number; commission_minor: number; status: string; created_at: string };

const TABS = ["Vue d'ensemble", "Utilisateurs", "Candidatures", "Produits", "Communautés", "Ventes"] as const;
type Tab = (typeof TABS)[number];
const ROLES = ["visiteur", "createur", "createur_pro", "membre"] as const;
const roleLabel: Record<string, string> = { visiteur: "Visiteur", createur: "Créateur", createur_pro: "Créateur Pro", membre: "Membre" };

export default function Admin() {
  const { isAdmin, loading } = useIsAdmin();
  const [tab, setTab] = useState<Tab>("Vue d'ensemble");
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [apps, setApps] = useState<Application[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const load = useCallback(async () => {
    const s = getSupabase();
    if (!s) return;
    const [p, a, pr, c, o] = await Promise.all([
      s.from("profiles").select("id, full_name, role, is_trainer, is_admin, created_at").order("created_at", { ascending: false }),
      s.from("trainer_applications").select("id, user_id, expertise, bio, status, created_at").order("created_at", { ascending: false }),
      s.from("products").select("id, title, kind, price_minor, currency, published, owner_id").order("created_at", { ascending: false }),
      s.from("communities").select("id, name, description, owner_id").order("created_at", { ascending: false }),
      s.from("orders").select("id, amount_minor, commission_minor, status, created_at").order("created_at", { ascending: false }),
    ]);
    const err = [p, a, pr, c, o].find((r) => r.error)?.error;
    if (err) setMessage(err.message);
    setProfiles((p.data as Profile[]) ?? []);
    setApps((a.data as Application[]) ?? []);
    setProducts((pr.data as Product[]) ?? []);
    setCommunities((c.data as Community[]) ?? []);
    setOrders((o.data as Order[]) ?? []);
  }, []);

  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  if (loading) return <p className="muted">Chargement…</p>;
  if (!isAdmin) {
    return (
      <header className="pg-hero">
        <span className="pg-kicker">Administration</span>
        <h1>Accès réservé</h1>
        <p className="pg-lead">Cet espace est réservé aux administrateurs d'Okours. Connectez-vous avec un compte administrateur.</p>
      </header>
    );
  }

  const nameOf = (id: string) => profiles.find((p) => p.id === id)?.full_name ?? "—";
  const paid = orders.filter((o) => o.status === "paye" || o.status === "payé" || o.status === "completed");
  const revenue = paid.reduce((s, o) => s + o.amount_minor, 0);
  const commission = paid.reduce((s, o) => s + o.commission_minor, 0);
  const subscribers = profiles.filter((p) => p.role !== "visiteur");
  const mrr = subscribers.reduce((s, p) => s + (plans.find((pl) => pl.id === p.role)?.monthlyPriceUsd ?? 0), 0);
  const pendingApps = apps.filter((a) => a.status === "en_attente");

  async function act(fn: () => PromiseLike<{ error: { message: string } | null }>, ok: string) {
    const { error } = await fn();
    setMessage(error ? error.message : ok);
    await load();
  }
  const s = getSupabase()!;

  return (
    <>
      <header className="pg-hero">
        <span className="pg-kicker">Administration</span>
        <h1>Espace administrateur</h1>
        <p className="pg-lead">Utilisateurs, abonnements, candidatures, modération et ventes de la plateforme.</p>
      </header>

      <div className="adm-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "chip on" : "chip"} onClick={() => setTab(t)}>
            {t}{t === "Candidatures" && pendingApps.length ? ` (${pendingApps.length})` : ""}
          </button>
        ))}
      </div>
      {message && <p role="status" className="muted" style={{ margin: "12px 0" }}>{message}</p>}

      {tab === "Vue d'ensemble" && (
        <div className="adm-stats">
          <div className="adm-stat"><span>Utilisateurs</span><strong>{profiles.length}</strong></div>
          <div className="adm-stat"><span>Abonnés</span><strong>{subscribers.length}</strong></div>
          <div className="adm-stat"><span>Abonnements / mois (estimation)</span><strong>{formatMoney(mrr, "USD")}</strong></div>
          <div className="adm-stat"><span>Candidatures en attente</span><strong>{pendingApps.length}</strong></div>
          <div className="adm-stat"><span>Produits publiés</span><strong>{products.filter((p) => p.published).length} / {products.length}</strong></div>
          <div className="adm-stat"><span>Communautés</span><strong>{communities.length}</strong></div>
          <div className="adm-stat"><span>Ventes payées</span><strong>{paid.length}</strong></div>
          <div className="adm-stat"><span>Commission Okours ({SALES_COMMISSION_RATE * 100} %)</span><strong>{commission.toLocaleString("fr-FR")}</strong></div>
        </div>
      )}

      {tab === "Utilisateurs" && (
        <div className="adm-table">
          <div className="adm-row adm-head"><span>Nom</span><span>Abonnement</span><span>Statut</span><span>Inscrit le</span></div>
          {profiles.map((p) => (
            <div className="adm-row" key={p.id}>
              <span><b>{p.full_name}</b></span>
              <span>
                <select className="field" value={p.role} aria-label={`Abonnement de ${p.full_name}`}
                  onChange={(e) => act(() => s.rpc("admin_set_role", { target: p.id, new_role: e.target.value }), "Abonnement mis à jour.")}>
                  {ROLES.map((r) => <option key={r} value={r}>{roleLabel[r]}</option>)}
                </select>
              </span>
              <span className="tags">{p.is_admin && <span className="tag">Admin</span>}{p.is_trainer && <span className="tag">Formateur</span>}</span>
              <span className="muted">{new Date(p.created_at).toLocaleDateString("fr-FR")}</span>
            </div>
          ))}
        </div>
      )}

      {tab === "Candidatures" && (
        apps.length === 0 ? <div className="empty">Aucune candidature pour le moment.</div> : (
          <div className="grid">
            {apps.map((a) => (
              <article className="card" key={a.id}>
                <div className="row"><h3>{nameOf(a.user_id)}</h3><span className="spacer" /><span className="tag">{a.status.replace("_", " ")}</span></div>
                <p><b>Expertise :</b> {a.expertise}</p>
                {a.bio && <p className="muted">{a.bio}</p>}
                {a.status === "en_attente" && (
                  <div className="row">
                    <button className="btn primary" onClick={() => act(() => s.rpc("admin_review_application", { application: a.id, decision: "approuve" }), "Candidature approuvée.")}>Approuver</button>
                    <button className="btn" onClick={() => act(() => s.rpc("admin_review_application", { application: a.id, decision: "refuse" }), "Candidature refusée.")}>Refuser</button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )
      )}

      {tab === "Produits" && (
        products.length === 0 ? <div className="empty">Aucun produit pour le moment.</div> : (
          <div className="adm-table">
            <div className="adm-row adm-head"><span>Produit</span><span>Créateur</span><span>Prix</span><span>Statut</span></div>
            {products.map((p) => (
              <div className="adm-row" key={p.id}>
                <span><b>{p.title}</b> <span className="muted">· {p.kind}</span></span>
                <span>{nameOf(p.owner_id)}</span>
                <span>{p.price_minor.toLocaleString("fr-FR")} {p.currency}</span>
                <span>
                  <button className={p.published ? "btn on" : "btn"} onClick={() => act(() => s.from("products").update({ published: !p.published }).eq("id", p.id), p.published ? "Produit retiré." : "Produit publié.")}>
                    {p.published ? "Publié · retirer" : "Brouillon · publier"}
                  </button>
                </span>
              </div>
            ))}
          </div>
        )
      )}

      {tab === "Communautés" && (
        communities.length === 0 ? <div className="empty">Aucune communauté pour le moment.</div> : (
          <div className="grid">
            {communities.map((c) => (
              <article className="card" key={c.id}>
                <h3>{c.name}</h3>
                <p className="muted">{c.description || "Sans description"}</p>
                <p className="muted" style={{ fontSize: 13 }}>Propriétaire : {nameOf(c.owner_id)}</p>
                {pendingDelete === c.id ? (
                  <div className="row">
                    <button className="btn primary" onClick={() => { setPendingDelete(null); act(() => s.from("communities").delete().eq("id", c.id), "Communauté supprimée."); }}>Confirmer la suppression</button>
                    <button className="btn" onClick={() => setPendingDelete(null)}>Annuler</button>
                  </div>
                ) : (
                  <button className="btn" onClick={() => setPendingDelete(c.id)}>Supprimer</button>
                )}
              </article>
            ))}
          </div>
        )
      )}

      {tab === "Ventes" && (
        <>
          <div className="adm-stats">
            <div className="adm-stat"><span>Chiffre d'affaires payé</span><strong>{revenue.toLocaleString("fr-FR")}</strong></div>
            <div className="adm-stat"><span>Commission Okours (2 %)</span><strong>{commission.toLocaleString("fr-FR")}</strong></div>
            <div className="adm-stat"><span>Commandes</span><strong>{orders.length}</strong></div>
          </div>
          {orders.length === 0 ? <div className="empty" style={{ marginTop: 16 }}>Aucune vente pour le moment. Les commandes apparaîtront ici une fois les paiements Chariow branchés.</div> : (
            <div className="adm-table" style={{ marginTop: 16 }}>
              <div className="adm-row adm-head"><span>Date</span><span>Montant</span><span>Commission</span><span>Statut</span></div>
              {orders.map((o) => (
                <div className="adm-row" key={o.id}>
                  <span>{new Date(o.created_at).toLocaleDateString("fr-FR")}</span>
                  <span>{o.amount_minor.toLocaleString("fr-FR")}</span>
                  <span>{o.commission_minor.toLocaleString("fr-FR")}</span>
                  <span className="tag">{o.status}</span>
                </div>
              ))}
            </div>
          )}
          <p className="muted" style={{ fontSize: 13, marginTop: 10 }}>Montants dans la devise de chaque boutique, sans conversion.</p>
        </>
      )}
    </>
  );
}
