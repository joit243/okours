"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { BuyButton } from "@/components/BuyButton";
import { formatPrice, type Product } from "@/lib/data";

// Types de produits, comme les catégories d'une boutique Chariow.
export const PRODUCT_TYPES: { id: string; label: string; text: string; icon: ReactNode }[] = [
  { id: "Fichier", label: "Fichiers", text: "Presets, sons, photos, documents à télécharger.", icon: <path d="M7 3h7l5 5v13H7zM14 3v5h5" /> },
  { id: "Ebook", label: "Ebooks", text: "Guides et livres numériques, lus sur tous les écrans.", icon: <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM8 7h7" /> },
  { id: "Template", label: "Templates", text: "Modèles Canva, Notion, pages de vente prêts à l'emploi.", icon: <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M4 10h16M10 10v10" /></> },
  { id: "Licence", label: "Licences", text: "Logiciels, plugins et clés d'activation.", icon: <><circle cx="8" cy="15" r="4" /><path d="M11 12l8-8M16 7l2 2" /></> },
  { id: "Bundle", label: "Bundles", text: "Plusieurs produits réunis à un prix avantageux.", icon: <><path d="M3 8l9-5 9 5-9 5z" /><path d="M3 8v8l9 5 9-5V8" /></> },
  { id: "Coaching", label: "Coaching", text: "Séances individuelles et accompagnements.", icon: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></> },
];

const toneOf = (type: string) => ({ Fichier: "t-business", Ebook: "t-creation", Template: "t-marketing", Licence: "t-tech", Bundle: "t-business", Coaching: "t-creation" } as Record<string, string>)[type] ?? "t-business";

/** Catalogue de la boutique : types, recherche, tri. */
export function ShopExplorer({ products }: { products: Product[] }) {
  const [type, setType] = useState("Tous");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("recent");
  const current = PRODUCT_TYPES.find((t) => t.id === type);

  const list = useMemo(() => {
    const l = products.filter((p) => (type === "Tous" || p.type === type) &&
      (q.trim() === "" || `${p.title} ${p.seller ?? ""} ${p.type}`.toLowerCase().includes(q.trim().toLowerCase())));
    if (sort === "asc") return [...l].sort((a, b) => a.price - b.price);
    if (sort === "desc") return [...l].sort((a, b) => b.price - a.price);
    return l;
  }, [products, type, q, sort]);

  return (
    <div className="ck-explorer">
      <div className="sh-types" role="tablist" aria-label="Types de produits">
        <button role="tab" aria-selected={type === "Tous"} className={type === "Tous" ? "sh-type on" : "sh-type"} onClick={() => setType("Tous")}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></svg>
          Tout
        </button>
        {PRODUCT_TYPES.map((t) => (
          <button key={t.id} role="tab" aria-selected={type === t.id} className={type === t.id ? "sh-type on" : "sh-type"} onClick={() => setType(t.id)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{t.icon}</svg>
            {t.label}
          </button>
        ))}
      </div>
      {current && <p className="sh-type-text">{current.text}</p>}

      <div className="ck-filters" style={{ marginTop: 14 }}>
        <input className="field ck-search" type="search" placeholder="Rechercher un produit, un créateur…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un produit" />
        <select className="field" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Trier">
          <option value="recent">Plus récents</option>
          <option value="asc">Prix croissant</option>
          <option value="desc">Prix décroissant</option>
        </select>
      </div>
      <p className="muted ck-count" style={{ marginTop: 10 }}>{list.length} produit{list.length > 1 ? "s" : ""}</p>

      {list.length === 0 ? <div className="empty">Aucun produit dans cette catégorie pour le moment.</div> : (
        <div className="ck-grid">
          {list.map((p) => {
            const t = PRODUCT_TYPES.find((x) => x.id === p.type);
            return (
              <article className="ck-card" key={p.id}>
                <div className={`ck-thumb ${toneOf(p.type)}${p.cover ? " has-img" : ""}`}>
                  {p.cover && <img src={p.cover} alt="" className="ck-img" />}
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{t?.icon ?? PRODUCT_TYPES[0].icon}</svg>
                  <span className="ck-cat">{p.type}</span>
                  {p.stock !== "Illimité" && <span className="ck-free">{p.stock}</span>}
                </div>
                <div className="ck-body">
                  <h3>{/^[0-9a-f-]{36}$/i.test(p.id) ? <Link href={`/produit/${p.id}`} className="ck-title-link">{p.title}</Link> : p.title}</h3>
                  {p.summary && <p className="muted" style={{ fontSize: 14 }}>{p.summary}</p>}
                  {p.seller && <p className="ck-author"><span className="ck-avatar" aria-hidden="true">{p.seller.split(" ").map((w) => w[0]).join("").slice(0, 2)}</span>{p.seller}</p>}
                  <div className="ck-foot">
                    <span className="ck-price">{formatPrice(p.price)}</span>
                    <BuyButton id={p.id} title={p.title} free={p.price === 0} />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
