"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { useRole } from "@/lib/roles";
import { SALES_COMMISSION_RATE } from "@/lib/plans";

type Product = { id: string; title: string; kind: string; price_minor: number; currency: string; published: boolean; cover_url: string | null };
type Sale = { id: string; amount_minor: number; commission_minor: number; status: string; created_at: string; buyer: { full_name: string } | null; products: { title: string; currency: string; owner_id: string } | null };

const PAID = ["paye", "payé", "completed", "settled"];
const kindLabel: Record<string, string> = { digital: "Fichier", ebook: "Ebook", template: "Template", licence: "Licence", bundle: "Bundle", service: "Coaching", course: "Cours" };

/** Tableau de bord du créateur connecté : ses produits, qui a acheté, ses revenus après commission. */
export function CreatorDashboard({ version = 0 }: { version?: number }) {
  const { user } = useRole();
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);

  useEffect(() => {
    const c = getSupabase();
    if (!c || !user) return;
    c.from("products").select("id, title, kind, price_minor, currency, published, cover_url").eq("owner_id", user.id).order("created_at", { ascending: false })
      .then(({ data }) => setProducts((data as Product[]) ?? []));
    c.from("orders").select("id, amount_minor, commission_minor, status, created_at, buyer:profiles(full_name), products!inner(title, currency, owner_id)")
      .eq("products.owner_id", user.id).order("created_at", { ascending: false })
      .then(({ data }) => setSales((data as unknown as Sale[]) ?? []));
  }, [user, version]);

  const paid = sales.filter((s) => PAID.includes(s.status));
  const gross = paid.reduce((t, s) => t + s.amount_minor, 0);
  const fees = paid.reduce((t, s) => t + s.commission_minor, 0);
  const currency = paid[0]?.products?.currency ?? products[0]?.currency ?? "";
  const buyers = new Set(paid.map((s) => s.buyer?.full_name)).size;

  return (
    <>
      <div className="adm-stats" style={{ marginBottom: 24 }}>
        <div className="adm-stat"><span>Produits</span><strong>{products.length}</strong></div>
        <div className="adm-stat"><span>Ventes payées</span><strong>{paid.length}</strong></div>
        <div className="adm-stat"><span>Acheteurs</span><strong>{buyers}</strong></div>
        <div className="adm-stat"><span>Chiffre d'affaires</span><strong>{gross.toLocaleString("fr-FR")} {currency}</strong></div>
        <div className="adm-stat"><span>Vous recevez (après {SALES_COMMISSION_RATE * 100} %)</span><strong>{(gross - fees).toLocaleString("fr-FR")} {currency}</strong></div>
      </div>

      <div className="section-head"><div><h2>Qui a acheté</h2><p>Chaque vente de vos produits et cours.</p></div></div>
      {sales.length === 0 ? <div className="empty" style={{ marginBottom: 24 }}>Aucune vente pour le moment.</div> : (
        <div className="adm-table" style={{ marginBottom: 24 }}>
          <div className="adm-row adm-head"><span>Acheteur</span><span>Produit</span><span>Montant</span><span>Statut · date</span></div>
          {sales.map((s) => (
            <div className="adm-row" key={s.id}>
              <span><b>{s.buyer?.full_name ?? "—"}</b></span>
              <span>{s.products?.title ?? "—"}</span>
              <span>{s.amount_minor.toLocaleString("fr-FR")} {s.products?.currency}</span>
              <span className="muted">{s.status} · {new Date(s.created_at).toLocaleDateString("fr-FR")}</span>
            </div>
          ))}
        </div>
      )}

      <div className="section-head"><div><h2>Mes produits et cours</h2><p>Un produit apparaît dans la boutique une fois publié par l'équipe Okours.</p></div><a className="btn primary" href="/espace-createur/nouveau">＋ Ajouter une offre</a></div>
      {products.length === 0 ? <div className="empty" style={{ marginBottom: 24 }}>Vous n'avez pas encore de produit ni de cours. Cliquez sur « Ajouter une offre ».</div> : (
        <div className="adm-table" style={{ marginBottom: 24 }}>
          <div className="adm-row adm-head"><span>Produit</span><span>Type</span><span>Prix</span><span>Statut</span></div>
          {products.map((p) => (
            <div className="adm-row" key={p.id}>
              <span className="cd-prod">
                {p.cover_url ? <img src={p.cover_url} alt="" className="cd-thumb" /> : <span className="cd-thumb cd-thumb-empty" aria-hidden="true">{(kindLabel[p.kind] ?? p.kind).slice(0, 1)}</span>}
                <span><b>{p.title}</b><br /><span className="row" style={{ gap: 10 }}><a className="ok-link" style={{ margin: 0, fontSize: 12.5 }} href={`/produit/${p.id}/modifier`}>Modifier</a><a className="ok-link" style={{ margin: 0, fontSize: 12.5 }} href={`/produit/${p.id}`}>Aperçu</a></span></span>
              </span>
              <span>{kindLabel[p.kind] ?? p.kind}</span>
              <span>{p.price_minor.toLocaleString("fr-FR")} {p.currency}</span>
              <span><span className="tag">{p.published ? "Publié" : "Brouillon"}</span></span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
