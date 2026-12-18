"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { useCan, useRole } from "@/lib/roles";
import { CoverPicker } from "@/components/CoverPicker";
import { FileManager } from "@/components/ProductFiles";
import { PRODUCT_KINDS } from "@/components/ProductForm";

type P = { id: string; title: string; kind: string; price_minor: number; currency: string; description: string | null; published: boolean; owner_id: string; cover_url: string | null };
type L = { id?: string; title: string; content: string; video_url: string };

const db = () => getSupabase()!;

/** Modifier un produit, un service ou une formation : infos, vignette, leçons, pièces jointes. */
export default function Modifier() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading } = useRole();
  const isAdmin = useCan("admin");
  const isStaff = useCan("moderateur");
  const [p, setP] = useState<P | null | undefined>(undefined);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [price, setPrice] = useState("0");
  const [currency, setCurrency] = useState("XOF");
  const [kind, setKind] = useState("digital");
  const [cover, setCover] = useState<string | null>(null);
  const [lessons, setLessons] = useState<L[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [slug, setSlug] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await db().from("products").select("id, title, kind, price_minor, currency, description, published, owner_id, cover_url").eq("id", id).maybeSingle();
    const x = data as P | null;
    setP(x);
    if (!x) return;
    setTitle(x.title); setDesc(x.description ?? ""); setPrice(String(x.price_minor)); setCurrency(x.currency); setKind(x.kind); setCover(x.cover_url);
    if (x.kind === "course") {
      const { data: ls } = await db().from("lessons").select("id, title, content, video_url").eq("product_id", id).order("position");
      setLessons(((ls ?? []) as { id: string; title: string; content: string | null; video_url: string | null }[]).map((l) => ({ id: l.id, title: l.title, content: l.content ?? "", video_url: l.video_url ?? "" })));
      setRemoved([]);
    }
    const { data: st } = await db().from("stores").select("slug").eq("owner_id", x.owner_id).maybeSingle();
    setSlug(st?.slug ?? null);
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (p === undefined || loading) return <p className="muted">Chargement…</p>;
  if (!p || !user || (user.id !== p.owner_id && !isStaff)) {
    return <section className="pay-status"><h1>Modification impossible</h1><p>Ce produit n'existe pas ou vous n'en êtes pas le créateur.</p><Link className="btn primary" href="/ma-boutique">Ma boutique</Link></section>;
  }
  const isCourse = p.kind === "course";
  const isOwner = user.id === p.owner_id;

  const setL = (i: number, k: keyof L, v: string) => setLessons(lessons.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const move = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= lessons.length) return; const l = [...lessons]; [l[i], l[j]] = [l[j], l[i]]; setLessons(l); };
  const drop = (i: number) => { const l = lessons[i]; if (l.id) setRemoved([...removed, l.id]); setLessons(lessons.filter((_, j) => j !== i)); };

  async function save() {
    const n = Number(price);
    if (title.trim().length < 2) return setMsg("Donnez un titre.");
    if (!Number.isInteger(n) || n < 0) return setMsg("Le prix doit être un nombre entier (0 = gratuit).");
    if (isCourse && lessons.some((l) => !l.title.trim())) return setMsg("Chaque leçon doit avoir un titre.");
    if (isCourse && lessons.some((l) => l.video_url && !/^https:\/\//.test(l.video_url.trim()))) return setMsg("Les liens vidéo doivent commencer par https://");
    setBusy(true); setMsg(null);
    const { error } = await db().from("products").update({
      title: title.trim(), description: desc.trim() || null, price_minor: n, currency, cover_url: cover, ...(isCourse ? {} : { kind }),
    }).eq("id", p!.id);
    if (error) { setBusy(false); return setMsg(error.message); }
    if (isCourse) {
      if (removed.length) {
        const r = await db().from("lessons").delete().in("id", removed);
        if (r.error) { setBusy(false); return setMsg(r.error.message); }
      }
      for (const [i, l] of lessons.entries()) {
        const row = { title: l.title.trim(), content: l.content.trim() || null, video_url: l.video_url.trim() || null, position: i + 1 };
        const r = l.id ? await db().from("lessons").update(row).eq("id", l.id) : await db().from("lessons").insert({ ...row, product_id: p!.id });
        if (r.error) { setBusy(false); return setMsg(r.error.message); }
      }
    }
    setBusy(false);
    setMsg("Modifications enregistrées ✓");
    load();
  }

  async function remove() {
    if (!window.confirm(`Supprimer définitivement « ${p!.title} » ? Ses fichiers et leçons seront aussi supprimés.`)) return;
    const { data: fs } = await db().from("product_files").select("path").eq("product_id", p!.id);
    const { error } = await db().from("products").delete().eq("id", p!.id);
    if (error) return setMsg(error.message.includes("foreign key") ? "Ce produit a déjà été acheté : retirez-le plutôt de la vente." : error.message);
    const paths = ((fs ?? []) as { path: string | null }[]).map((f) => f.path).filter((x): x is string => !!x);
    if (paths.length) await db().storage.from("fichiers").remove(paths);
    router.push(slug ? `/boutique/${slug}` : "/ma-boutique");
  }

  return (
    <div className="ed-page">
      <div className="ed-top">
        <Link href={slug ? `/boutique/${slug}` : "/ma-boutique"} className="ok-link" style={{ margin: 0 }}>← {isOwner ? "Ma boutique" : "La boutique"}</Link>
        <span className="spacer" />
        <span className={p.published ? "tag" : "tag tag-warn"}>{p.published ? "Publié" : "Brouillon · en attente de validation"}</span>
        <Link className="btn" href={`/produit/${p.id}`}>Voir l'aperçu</Link>
      </div>
      <h1 className="ed-title">Modifier {isCourse ? "la formation" : p.kind === "service" ? "le service" : "le produit"}</h1>

      <div className="ed-grid">
        <div className="ed-main">
          <section className="panel cr-form">
            <h3>Informations</h3>
            <label>Titre<input className="field" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
            <CoverPicker value={cover} onChange={setCover} />
            {!isCourse && <label>Type<select className="field" value={kind} onChange={(e) => setKind(e.target.value)}>{PRODUCT_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select></label>}
            <label>Prix (0 = gratuit)<div className="price-row">
              <input className="field" type="number" inputMode="numeric" min={0} step={1} value={price} onChange={(e) => setPrice(e.target.value)} />
              <select className="field" value={currency} onChange={(e) => setCurrency(e.target.value)} aria-label="Devise"><option value="XOF">FCFA</option><option value="CDF">CDF</option><option value="USD">USD</option><option value="EUR">EUR</option></select>
            </div></label>
            <label>Description<textarea className="field" rows={5} value={desc} onChange={(e) => setDesc(e.target.value)} /></label>
          </section>

          {isCourse && (
            <section className="panel cr-form">
              <div className="row"><h3>Leçons</h3><span className="spacer" /><span className="muted">{lessons.length}</span></div>
              {lessons.map((l, i) => (
                <div className="cr-lesson" key={l.id ?? `n${i}`}>
                  <div className="row" style={{ gap: 6 }}>
                    <span className="cr-n">{i + 1}</span>
                    <input className="field" style={{ flex: 1 }} value={l.title} onChange={(e) => setL(i, "title", e.target.value)} placeholder="Titre de la leçon" aria-label={`Titre de la leçon ${i + 1}`} />
                    <button type="button" className="btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Monter">↑</button>
                    <button type="button" className="btn" onClick={() => move(i, 1)} disabled={i === lessons.length - 1} aria-label="Descendre">↓</button>
                    <button type="button" className="btn" onClick={() => drop(i)} aria-label="Supprimer la leçon">✕</button>
                  </div>
                  <input className="field" value={l.video_url} onChange={(e) => setL(i, "video_url", e.target.value)} placeholder="Vidéo principale : lien YouTube, Vimeo… (facultatif)" />
                  <textarea className="field" rows={2} value={l.content} onChange={(e) => setL(i, "content", e.target.value)} placeholder="Texte, consignes ou exercice (facultatif)" />
                </div>
              ))}
              <button type="button" className="btn" onClick={() => setLessons([...lessons, { title: "", content: "", video_url: "" }])}>+ Ajouter une leçon</button>
              <p className="muted" style={{ fontSize: 13 }}>Enregistrez d'abord une nouvelle leçon pour pouvoir y joindre des fichiers dans « Pièces jointes ».</p>
            </section>
          )}

          <div className="ed-save">
            <button className="btn primary" onClick={save} disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer les modifications"}</button>
            {msg && <span role="status" className="muted">{msg}</span>}
          </div>

          <FileManager productId={p.id} ownerId={p.owner_id} lessons={lessons.filter((l) => l.id).map((l) => ({ id: l.id!, title: l.title }))} />
        </div>

        <aside className="ed-side">
          <div className="panel">
            <h3>Conseils</h3>
            <ul className="ed-tips">
              <li>Une vignette claire et un titre précis donnent envie d'acheter.</li>
              <li>Décrivez le résultat obtenu, pas seulement le contenu.</li>
              <li>Marquez un fichier comme « extrait gratuit » pour rassurer les visiteurs.</li>
              <li>Vidéo de plus de 50 Mo : mettez-la sur YouTube en « non répertoriée » et collez le lien.</li>
            </ul>
          </div>
          {(isOwner || isAdmin) && (
            <div className="panel">
              <h3>Zone sensible</h3>
              <button className="btn ed-danger" onClick={remove}>Supprimer ce {isCourse ? "cours" : "produit"}</button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
