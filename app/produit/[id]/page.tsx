"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { useCan, useRole } from "@/lib/roles";
import { formatMoney } from "@/lib/currency";
import { BuyButton } from "@/components/BuyButton";
import { FreePreview, ProductFileList } from "@/components/ProductFiles";
import { FILE_FIELDS, fileKind, formatSize, type ProductFile } from "@/lib/files";
import { initials } from "@/lib/stores";
import { loginThen } from "@/lib/links";

type Product = { id: string; title: string; kind: string; price_minor: number; currency: string; description: string | null; published: boolean; owner_id: string; created_at: string; cover_url: string | null };
type Owner = { full_name: string; avatar_url: string | null; bio: string | null; is_trainer: boolean | null };
type Outline = { lesson_id: string; position: number; title: string; has_video: boolean; has_content: boolean };

const KIND: Record<string, string> = { digital: "Fichier", ebook: "Ebook", template: "Template", licence: "Licence", bundle: "Bundle", service: "Coaching", course: "Formation" };

/** Aperçu détaillé d'un produit ou d'une formation : description, programme, fichiers inclus, créateur, achat. */
export default function Apercu() {
  const { id } = useParams<{ id: string }>();
  const { user, view, actual } = useRole();
  const [clientView, setClientView] = useState(false);
  const isStaff = useCan("moderateur");
  const [p, setP] = useState<Product | null | undefined>(undefined);
  const [owner, setOwner] = useState<Owner | null>(null);
  const [store, setStore] = useState<{ name: string; slug: string } | null>(null);
  const [outline, setOutline] = useState<Outline[]>([]);
  const [files, setFiles] = useState<ProductFile[]>([]);
  const [fresh, setFresh] = useState(false);
  useEffect(() => { setFresh(new URLSearchParams(window.location.search).has("nouveau")); }, []);
  const [realAccess, setAccess] = useState(false);
  const [done, setDone] = useState(0);

  const load = useCallback(async () => {
    const c = getSupabase();
    if (!c || !/^[0-9a-f-]{36}$/i.test(id)) return setP(null);
    const { data } = await c.from("products").select("id, title, kind, price_minor, currency, description, published, owner_id, created_at, cover_url").eq("id", id).maybeSingle();
    const prod = data as Product | null;
    setP(prod);
    if (!prod) return;
    const [o, s, ol, f, a] = await Promise.all([
      c.from("profiles").select("full_name, avatar_url, bio, is_trainer").eq("id", prod.owner_id).maybeSingle(),
      c.from("stores").select("name, slug").eq("owner_id", prod.owner_id).maybeSingle(),
      c.rpc("product_outline", { p: prod.id }),
      c.from("product_files").select(FILE_FIELDS).eq("product_id", prod.id).order("position"),
      c.rpc("has_product_access", { p: prod.id }),
    ]);
    setOwner(o.data as Owner | null);
    setStore(s.data as { name: string; slug: string } | null);
    setOutline((ol.data ?? []) as Outline[]);
    setFiles((f.data ?? []) as ProductFile[]);
    setAccess(Boolean(a.data));
    if (a.data && user) {
      const ids = ((ol.data ?? []) as Outline[]).map((l) => l.lesson_id);
      if (ids.length) {
        const { count } = await c.from("lesson_progress").select("lesson_id", { count: "exact", head: true }).eq("user_id", user.id).in("lesson_id", ids);
        setDone(count ?? 0);
      }
    }
  }, [id, user]);
  useEffect(() => { load().catch(() => setP(null)); }, [load]);

  if (p === undefined) return <p className="muted">Chargement…</p>;
  if (p === null) {
    return (
      <section className="pay-status">
        <span className="pg-kicker">Aperçu</span><h1>Produit introuvable</h1>
        <p>Ce produit n'existe pas ou n'est pas encore publié.</p>
        <Link className="btn primary" href="/boutique">Retour à la boutique</Link>
      </section>
    );
  }

  // En mode « Voir en tant que » ou « Voir comme un client », on montre exactement ce que voit un client qui n'a pas payé.
  const previewing = view !== actual || clientView;
  const access = realAccess && !previewing;
  const isOwner = user?.id === p.owner_id;
  const isCourse = p.kind === "course";
  const free = p.price_minor === 0;
  const counts = files.reduce<Record<string, number>>((m, f) => { const k = fileKind(f.mime, f.name, f.is_link); m[k] = (m[k] ?? 0) + 1; return m; }, {});
  const totalSize = files.reduce((n, f) => n + (f.size ?? 0), 0);
  const globalFiles = files.filter((f) => !f.lesson_id);
  const pct = outline.length ? Math.round((done / outline.length) * 100) : 0;
  const includes = [
    isCourse && outline.length > 0 && `${outline.length} leçon${outline.length > 1 ? "s" : ""}`,
    outline.filter((l) => l.has_video).length > 0 && `${outline.filter((l) => l.has_video).length} vidéo${outline.filter((l) => l.has_video).length > 1 ? "s" : ""} de cours`,
    counts.video && `${counts.video} fichier${counts.video > 1 ? "s" : ""} vidéo`,
    counts.audio && `${counts.audio} fichier${counts.audio > 1 ? "s" : ""} audio`,
    counts.pdf && `${counts.pdf} ebook${counts.pdf > 1 ? "s" : ""} / PDF`,
    counts.link && `${counts.link} lien${counts.link > 1 ? "s" : ""} (vidéo, Drive…)`,
    (counts.document || counts.archive || counts.image) && `${(counts.document ?? 0) + (counts.archive ?? 0) + (counts.image ?? 0)} autre${((counts.document ?? 0) + (counts.archive ?? 0) + (counts.image ?? 0)) > 1 ? "s" : ""} fichier${((counts.document ?? 0) + (counts.archive ?? 0) + (counts.image ?? 0)) > 1 ? "s" : ""}`,
    totalSize > 0 && `${formatSize(totalSize)} au total`,
    isCourse && "Certificat Okours à la fin du cours",
    "Accès à vie depuis votre compte",
  ].filter(Boolean) as string[];

  return (
    <div className="pd-page">
      {fresh && <p className="sub-ok pd-fresh">✓ C'est enregistré ! Voici la page que verront vos clients.</p>}
      {!p.published && <p className="role-warn st-closed">Brouillon : visible seulement par vous et l'équipe Okours, jusqu'à sa publication.</p>}
      {(isOwner || isStaff) && (
        <div className="pd-owner">
          <span>{isOwner ? "Votre offre" : "Gestion"}</span>
          <span className="spacer" />
          <button className={clientView ? "btn on" : "btn"} onClick={() => setClientView(!clientView)}>{clientView ? "✓ Vue client (sans achat)" : "👁 Voir comme un client"}</button>
          <Link className="btn primary" href={`/produit/${p.id}/modifier`}>✎ Modifier, leçons et fichiers</Link>
          {store && <Link className="btn" href={`/boutique/${store.slug}`}>Ma boutique</Link>}
        </div>
      )}

      <header className="pd-hero">
        <div className={p.cover_url ? "pd-cover has-img" : "pd-cover"}>{p.cover_url ? <img src={p.cover_url} alt={p.title} /> : <span>{KIND[p.kind] ?? p.kind}</span>}</div>
        <div className="pd-head">
          <span className="pg-kicker">{isCourse ? "Formation" : KIND[p.kind] ?? "Produit"}</span>
          <h1>{p.title}</h1>
          <p className="st-by muted">
            par <b>{owner?.full_name ?? "un créateur Okours"}</b>
            {owner?.is_trainer && <span className="tag">Formateur Okours</span>}
            {store && <> · <Link className="ok-link" style={{ margin: 0 }} href={`/boutique/${store.slug}`}>{store.name}</Link></>}
          </p>
          <div className="pd-buy">
            <span className="pd-price">{free ? "Gratuit" : formatMoney(p.price_minor, p.currency)}</span>
            {access ? (
              isCourse
                ? <Link className="btn primary" href={`/apprendre/${p.id}`}>{done > 0 ? `Continuer le cours (${pct} %)` : "Commencer le cours"}</Link>
                : <a className="btn primary" href="#fichiers">Accéder à mes fichiers</a>
            ) : user ? <BuyButton id={p.id} title={p.title} free={free} />
              : <Link className="btn primary" href={loginThen(`/produit/${p.id}`)}>{free ? "S'inscrire gratuitement" : "Acheter"}</Link>}
            {!access && files.some((f) => f.is_preview && f.path) && <a className="btn" href="#apercu">📖 Lire l'aperçu gratuit</a>}
          </div>
          {access && !isOwner && <p className="sub-ok" style={{ marginTop: 8 }}>{isCourse ? "Vous êtes inscrit à ce cours." : "Vous avez accès à ce produit."}</p>}
        </div>
      </header>

      <div className="pd-body">
        <div className="pd-main">
          <section className="panel">
            <h2>Description</h2>
            <p style={{ whiteSpace: "pre-line" }}>{p.description || "Le créateur n'a pas encore ajouté de description."}</p>
          </section>

          {!access && <FreePreview files={files} />}

          {isCourse && (
            <section className="panel">
              <div className="row"><h2>Programme du cours</h2><span className="spacer" /><span className="muted">{outline.length} leçon{outline.length > 1 ? "s" : ""}</span></div>
              {access && outline.length > 0 && <div className="lp-bar" aria-label={`Progression ${pct} %`}><span style={{ width: `${pct}%` }} /></div>}
              {outline.length === 0 ? <div className="empty">Le programme sera bientôt disponible.</div> : (
                <ol className="pd-outline">
                  {outline.map((l, i) => {
                    const lf = files.filter((f) => f.lesson_id === l.lesson_id);
                    return (
                      <li key={l.lesson_id}>
                        <span className="cr-n">{i + 1}</span>
                        <div style={{ flex: 1 }}>
                          <b>{l.title}</b>
                          <span className="muted pd-badges">
                            {l.has_video && <span>▶ Vidéo</span>}{l.has_content && <span>📝 Contenu</span>}
                            {lf.length > 0 && <span>📎 {lf.length} fichier{lf.length > 1 ? "s" : ""}</span>}
                          </span>
                        </div>
                        {access ? <Link className="btn" href={`/apprendre/${p.id}?lecon=${l.lesson_id}`}>Ouvrir</Link> : <span className="pf-lock">🔒</span>}
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          )}

          <section className="panel" id="fichiers">
            <div className="row"><h2>{isCourse ? "Ressources du cours" : "Fichiers inclus"}</h2><span className="spacer" /><span className="muted">{files.length} fichier{files.length > 1 ? "s" : ""}</span></div>
            {realAccess && !previewing && (isOwner || isStaff) && (
              <p className="pd-note">🔓 Vous voyez ces fichiers parce que vous êtes {isOwner ? "le créateur" : "dans l'équipe Okours"}. Un client qui n'a pas payé voit un cadenas 🔒 et ne peut ni lire ni télécharger. <button className="ok-link" style={{ margin: 0, background: "none", border: 0, cursor: "pointer", padding: 0 }} onClick={() => setClientView(true)}>Vérifier en vue client →</button></p>
            )}
            <ProductFileList files={isCourse ? globalFiles : files} access={access} empty={isCourse && files.length > 0 ? "Les fichiers de ce cours sont rangés dans les leçons." : "Aucun fichier joint pour le moment."} />
          </section>

          {(isOwner || isStaff) && files.length === 0 && (
            <div className="empty">Aucun fichier joint. <Link className="ok-link" style={{ margin: 0 }} href={`/produit/${p.id}/modifier`}>Ajouter des fichiers ou des liens →</Link></div>
          )}
        </div>

        <aside className="pd-side">
          <section className="panel">
            <h3>Ce que vous obtenez</h3>
            <ul className="pd-includes">{includes.map((t) => <li key={t}>{t}</li>)}</ul>
            <p className="muted" style={{ fontSize: 13 }}>Paiement Mobile Money ou carte, sans quitter Okours.</p>
          </section>
          <section className="panel">
            <h3>{isCourse ? "Votre formateur" : "Le créateur"}</h3>
            <div className="st-owner" style={{ border: 0, padding: 0 }}>
              {owner?.avatar_url ? <img src={owner.avatar_url} alt="" className="adm-ava" /> : <span className="ck-avatar">{initials(owner?.full_name ?? "OK")}</span>}
              <div><b>{owner?.full_name ?? "Créateur"}</b>{owner?.bio && <p className="muted" style={{ fontSize: 13.5 }}>{owner.bio}</p>}</div>
            </div>
            {store && <Link className="btn" href={`/boutique/${store.slug}`} style={{ marginTop: 10 }}>Voir la boutique</Link>}
          </section>
        </aside>
      </div>
    </div>
  );
}
