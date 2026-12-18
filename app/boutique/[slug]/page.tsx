"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { useCan, useRole } from "@/lib/roles";
import { formatMoney } from "@/lib/currency";
import { BuyButton } from "@/components/BuyButton";
import { initials, PAYMENT_METHODS, STORE_FIELDS, type Store } from "@/lib/stores";

type Owner = { full_name: string; avatar_url: string | null; bio: string | null; city: string | null; is_trainer: boolean | null };
type Item = { id: string; title: string; kind: string; price_minor: number; currency: string; description: string | null; created_at: string; published: boolean };

const KIND: Record<string, string> = { digital: "Fichier", ebook: "Ebook", template: "Template", licence: "Licence", bundle: "Bundle", service: "Coaching", course: "Formation" };

/** Vitrine publique d'une boutique, comme une boutique Chariow : présentation, produits, paiements, contact. */
export default function Vitrine() {
  const { slug } = useParams<{ slug: string }>();
  const isAdmin = useCan("admin");
  const isStaff = useCan("moderateur");
  const { user, loading: roleLoading } = useRole();
  const [store, setStore] = useState<Store | null | undefined>(undefined);
  const [owner, setOwner] = useState<Owner | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [tab, setTab] = useState<"produits" | "apropos">("produits");
  const [kind, setKind] = useState("Tous");
  const [q, setQ] = useState("");
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    const c = getSupabase();
    if (!c) return setStore(null);
    const { data } = await c.from("stores").select(STORE_FIELDS).eq("slug", slug).maybeSingle();
    const s = data as Store | null;
    setStore(s);
    if (!s) return;
    // Le créateur et l'équipe voient aussi les brouillons (en attente de validation) ; les visiteurs, seulement ce qui est en vente.
    const seeDrafts = user?.id === s.owner_id || isStaff;
    let pq = c.from("products").select("id, title, kind, price_minor, currency, description, created_at, published").eq("owner_id", s.owner_id);
    if (!seeDrafts) pq = pq.eq("published", true);
    const [o, p] = await Promise.all([
      c.from("profiles").select("full_name, avatar_url, bio, city, is_trainer").eq("id", s.owner_id).maybeSingle(),
      pq.order("created_at", { ascending: false }),
    ]);
    setOwner(o.data as Owner | null);
    setItems((p.data ?? []) as Item[]);
  }, [slug, user?.id, isStaff]);
  useEffect(() => { if (!roleLoading) load().catch(() => setStore(null)); }, [load, roleLoading]);

  async function publish(i: Item) {
    const { error } = await getSupabase()!.from("products").update({ published: !i.published }).eq("id", i.id);
    setNote(error ? error.message : i.published ? "Produit retiré de la vente." : "Produit publié : il est maintenant visible par tous.");
    load();
  }

  const kinds = useMemo(() => ["Tous", ...Array.from(new Set(items.map((i) => KIND[i.kind] ?? i.kind)))], [items]);
  const list = items.filter((i) => (kind === "Tous" || (KIND[i.kind] ?? i.kind) === kind) && (q.trim() === "" || i.title.toLowerCase().includes(q.trim().toLowerCase())));

  if (store === undefined) return <p className="muted">Chargement de la boutique…</p>;
  if (store === null) {
    return (
      <section className="pay-status">
        <span className="pg-kicker">Boutique</span>
        <h1>Boutique introuvable</h1>
        <p>Cette boutique n'existe pas ou n'est plus ouverte.</p>
        <Link className="btn primary" href="/boutique#boutiques">Voir toutes les boutiques</Link>
      </section>
    );
  }

  const methods = PAYMENT_METHODS.filter((m) => store.payment_methods?.includes(m.id));
  const share = async () => {
    await navigator.clipboard?.writeText(window.location.href).catch(() => null);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };
  const setStatus = async (status: "ouverte" | "fermee") => {
    const { error } = await getSupabase()!.from("stores").update({ status }).eq("id", store.id);
    setNote(error ? error.message : status === "fermee" ? "Boutique fermée : elle n'est plus visible du public." : "Boutique rouverte.");
    load();
  };

  return (
    <div className="st-page" style={{ ["--st" as string]: store.accent || "#1f6bff" }}>
      {store.status === "fermee" && <p className="role-warn st-closed">Boutique fermée : seuls son propriétaire et l'équipe Okours la voient.</p>}
      {isAdmin && (
        <div className="st-admin">
          <span className="adm-badge">Admin</span>
          <span>Gestion de cette boutique</span>
          <span className="spacer" />
          {store.status === "fermee"
            ? <button className="btn primary" onClick={() => setStatus("ouverte")}>Rouvrir la boutique</button>
            : <button className="btn" onClick={() => setStatus("fermee")}>Fermer la boutique</button>}
          <Link className="btn" href="/gestion#boutiques">Toutes les boutiques</Link>
          {note && <span className="muted" role="status">{note}</span>}
        </div>
      )}

      <header className="st-hero">
        <div className="st-cover" aria-hidden="true" />
        <div className="st-id">
          {store.logo_url ? <img src={store.logo_url} alt={`Logo ${store.name}`} className="st-logo" /> : <span className="st-logo st-logo-txt" aria-hidden="true">{initials(store.name)}</span>}
          <div className="st-id-text">
            <h1>{store.name}</h1>
            {store.tagline && <p className="st-tagline">{store.tagline}</p>}
            <p className="muted st-by">
              par <b>{owner?.full_name ?? "un créateur Okours"}</b>
              {owner?.is_trainer && <span className="tag">Formateur Okours</span>}
              {owner?.city && <span> · {owner.city}</span>}
            </p>
          </div>
          <div className="st-actions">
            {user?.id === store.owner_id && <Link className="btn primary" href="/espace-createur#boutique">Modifier ma boutique</Link>}
            {store.whatsapp && <a className="btn primary" href={`https://wa.me/${store.whatsapp}`} target="_blank" rel="noopener noreferrer">Contacter sur WhatsApp</a>}
            <button className="btn" onClick={share}>{copied ? "Lien copié ✓" : "Partager"}</button>
          </div>
        </div>
        <div className="st-stats">
          <div><strong>{items.length}</strong><span>produit{items.length > 1 ? "s" : ""}</span></div>
          <div><strong>{methods.length}</strong><span>moyen{methods.length > 1 ? "s" : ""} de paiement</span></div>
          <div><strong>{new Date(store.created_at).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</strong><span>ouverte depuis</span></div>
        </div>
      </header>

      <div className="st-tabs" role="tablist">
        <button role="tab" aria-selected={tab === "produits"} className={tab === "produits" ? "on" : ""} onClick={() => setTab("produits")}>Produits</button>
        <button role="tab" aria-selected={tab === "apropos"} className={tab === "apropos" ? "on" : ""} onClick={() => setTab("apropos")}>À propos</button>
      </div>

      {tab === "produits" ? (
        <section className="st-section">
          {items.length > 0 && (
            <div className="ck-filters">
              <input className="field ck-search" type="search" placeholder="Rechercher dans la boutique…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher dans la boutique" />
              <div className="st-chips">
                {kinds.map((k) => <button key={k} className={kind === k ? "st-chip on" : "st-chip"} onClick={() => setKind(k)}>{k}</button>)}
              </div>
            </div>
          )}
          {list.length === 0 ? (
            <div className="empty">{items.length === 0 ? "Cette boutique n'a pas encore de produit en vente." : "Aucun produit ne correspond."}</div>
          ) : (
            <div className="st-grid">
              {list.map((i) => (
                <article className={i.published ? "st-card" : "st-card st-draft"} key={i.id}>
                  <div className="st-card-cover"><span>{KIND[i.kind] ?? i.kind}</span>{!i.published && <em className="st-draft-badge">Brouillon · en attente de validation</em>}</div>
                  <div className="st-card-body">
                    <h3><Link href={`/produit/${i.id}`} className="ck-title-link">{i.title}</Link></h3>
                    {i.description && <p className="muted st-card-desc">{i.description}</p>}
                    <Link href={`/produit/${i.id}`} className="ok-link" style={{ margin: 0, fontSize: 13 }}>Voir l'aperçu et le contenu →</Link>
                    <div className="ck-foot">
                      <span className="ck-price">{i.price_minor === 0 ? "Gratuit" : formatMoney(i.price_minor, i.currency)}</span>
                      {i.published ? <BuyButton id={i.id} title={i.title} free={i.price_minor === 0} /> : <span className="muted" style={{ fontSize: 12.5 }}>Visible par vous seul</span>}
                    </div>
                    {isStaff && <button className={i.published ? "btn" : "btn primary"} onClick={() => publish(i)}>{i.published ? "Retirer de la vente" : "✓ Publier dans la boutique"}</button>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="st-section st-about">
          <div>
            <h2>À propos de {store.name}</h2>
            <p style={{ whiteSpace: "pre-line" }}>{store.description || "Le créateur n'a pas encore rédigé sa présentation."}</p>
          </div>
          <div className="st-owner">
            {owner?.avatar_url ? <img src={owner.avatar_url} alt="" className="adm-ava" /> : <span className="ck-avatar">{initials(owner?.full_name ?? "OK")}</span>}
            <div><b>{owner?.full_name ?? "Créateur"}</b>{owner?.bio && <p className="muted">{owner.bio}</p>}</div>
          </div>
        </section>
      )}

      <section className="st-section st-pay">
        <h2>Paiement sécurisé</h2>
        <p className="muted">Les paiements de cette boutique passent par Chariow, sans quitter Okours. Votre produit est livré dès le paiement confirmé.</p>
        <div className="st-pay-list">
          {(methods.length ? methods : PAYMENT_METHODS.slice(0, 2)).map((m) => (
            <div key={m.id}><strong>{m.label}</strong><span>{m.detail}</span></div>
          ))}
        </div>
      </section>
    </div>
  );
}
