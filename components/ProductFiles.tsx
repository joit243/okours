"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { FILE_FIELDS, fileKind, formatSize, KIND_ICON, KIND_LABEL, pdfPageCount, saveAttachments, saveExtract, type Attachment, type ProductFile } from "@/lib/files";
import { embedUrl } from "@/lib/video";
import { AttachmentPicker } from "@/components/AttachmentPicker";

const db = () => getSupabase()!;

/** Ouvre un fichier privé : lien signé valable 10 minutes (la base vérifie le droit d'accès). */
async function signedUrl(f: ProductFile): Promise<string | null> {
  if (f.is_link) {
    const { data } = await db().rpc("open_product_link", { p_file: f.id });
    return (data as string | null) ?? null;
  }
  if (!f.path) return null;
  const { data } = await db().storage.from("fichiers").createSignedUrl(f.path, 600);
  return data?.signedUrl ?? null;
}

/** Liste des fichiers d'un produit, avec lecture intégrée (vidéo, audio, PDF) pour qui y a accès. */
export function ProductFileList({ files, access, empty }: { files: ProductFile[]; access: boolean; empty?: string }) {
  const [open, setOpen] = useState<{ id: string; url: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  if (files.length === 0) return empty ? <div className="empty">{empty}</div> : null;

  async function show(f: ProductFile, download = false) {
    setErr(null);
    const url = await signedUrl(f);
    if (!url) return setErr("Ouverture impossible : vérifiez que vous avez bien accès à ce produit.");
    if (download || (f.is_link && !embedUrl(url))) { window.open(url, "_blank", "noopener"); return; }
    setOpen(open?.id === f.id ? null : { id: f.id, url });
  }

  return (
    <div className="pf-list">
      {err && <p className="pay-err">{err}</p>}
      {files.map((f) => {
        const k = fileKind(f.mime, f.name, f.is_link);
        const can = access || f.is_preview;
        const playable = k === "video" || k === "audio" || k === "pdf" || k === "image";
        return (
          <div className="pf-item" key={f.id}>
            <div className="pf-row">
              <span className={`pf-ico pf-${k}`} aria-hidden="true">{KIND_ICON[k]}</span>
              <div className="pf-meta">
                <b>{f.name}</b>
                <span className="muted">{KIND_LABEL[k]}{f.size ? ` · ${formatSize(f.size)}` : ""}{f.is_preview ? " · Extrait gratuit" : ""}</span>
              </div>
              {can ? (
                <span className="row" style={{ gap: 6 }}>
                  {k === "link" ? (
                    <button className="btn" onClick={() => show(f)}>{open?.id === f.id ? "Fermer" : "Ouvrir le lien"}</button>
                  ) : (<>
                    {playable && <button className="btn" onClick={() => show(f)}>{open?.id === f.id ? "Fermer" : k === "pdf" ? "Lire" : k === "image" ? "Voir" : "Écouter / regarder"}</button>}
                    <button className="btn" onClick={() => show(f, true)}>Télécharger</button>
                  </>)}
                </span>
              ) : <span className="pf-lock" title="Disponible après l'achat">🔒 Après l'achat</span>}
            </div>
            {open?.id === f.id && (
              <div className="pf-player">
                {k === "link" && embedUrl(open.url) && <iframe src={embedUrl(open.url)!} title={f.name} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen className="pf-embed" />}
                {k === "video" && <video src={open.url} controls playsInline />}
                {k === "audio" && <audio src={open.url} controls />}
                {k === "pdf" && <iframe src={open.url} title={f.name} />}
                {k === "image" && <img src={open.url} alt={f.name} />}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Gestion des pièces jointes par le créateur : envoi (50 Mo max par fichier), leçon liée, extrait gratuit, suppression. */
export function FileManager({ productId, ownerId, lessons, onChange }: {
  productId: string; ownerId: string; lessons: { id: string; title: string }[]; onChange?: () => void;
}) {
  const [files, setFiles] = useState<ProductFile[]>([]);
  const [lesson, setLesson] = useState("");
  const [items, setItems] = useState<Attachment[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await db().from("product_files").select(FILE_FIELDS).eq("product_id", productId).order("position");
    setFiles((data ?? []) as ProductFile[]);
  }, [productId]);
  useEffect(() => { load(); }, [load]);

  async function send() {
    if (!items.length) return;
    setMsg(null); setBusy("Envoi en cours…");
    const errors = await saveAttachments(db(), ownerId, productId, items, lesson || null, files.length + 1, setBusy);
    setBusy(null);
    const ok = items.length - errors.length;
    setItems([]);
    setMsg(errors.length ? `${ok} ajouté(s). Problème : ${errors.join(" · ")}` : `${ok} élément${ok > 1 ? "s" : ""} ajouté${ok > 1 ? "s" : ""}.`);
    load(); onChange?.();
  }

  async function remove(f: ProductFile) {
    if (f.path) await db().storage.from("fichiers").remove([f.path]);
    const { error } = await db().from("product_files").delete().eq("id", f.id);
    setMsg(error ? error.message : "Fichier supprimé.");
    load(); onChange?.();
  }

  async function makeExtract(f: ProductFile) {
    if (!f.path) return;
    setMsg(null); setBusy(`Préparation de l'aperçu de « ${f.name} »…`);
    const { data } = await db().storage.from("fichiers").download(f.path);
    if (!data) { setBusy(null); return setMsg("Lecture du fichier impossible."); }
    const pages = await pdfPageCount(data);
    if (!pages || pages < 2) { setBusy(null); return setMsg("Ce PDF est trop court (ou protégé) pour en faire un aperçu."); }
    const n = Math.min(3, pages - 1);
    const err = await saveExtract(db(), ownerId, productId, data, f.name, n, f.lesson_id, files.length + 1);
    setBusy(null);
    setMsg(err ? `Aperçu impossible : ${err}` : `Aperçu créé : les visiteurs peuvent lire les ${n} premières pages.`);
    load(); onChange?.();
  }

  async function togglePreview(f: ProductFile) {
    await db().from("product_files").update({ is_preview: !f.is_preview }).eq("id", f.id);
    load(); onChange?.();
  }

  const lessonTitle = (id: string | null) => lessons.find((l) => l.id === id)?.title;

  return (
    <section className="panel pf-manager">
      <div className="row"><h3>Pièces jointes</h3><span className="spacer" /><span className="muted">{files.length} fichier{files.length > 1 ? "s" : ""}</span></div>
      <p className="muted" style={{ fontSize: 13.5 }}>Vidéo, audio, ebook, PDF, images ou liens (YouTube, Google Drive…). 50 Mo maximum par fichier. Tout est privé : seuls les acheteurs y accèdent, sauf ce que vous marquez comme extrait gratuit.</p>
      {lessons.length > 0 && (
        <label className="pf-upload-to">Rattacher à<select className="field" value={lesson} onChange={(e) => setLesson(e.target.value)}>
          <option value="">Tout le produit</option>
          {lessons.map((l, i) => <option key={l.id} value={l.id}>Leçon {i + 1} · {l.title}</option>)}
        </select></label>
      )}
      <AttachmentPicker compact value={items} onChange={setItems} />
      {items.length > 0 && <div><button className="btn primary" onClick={send} disabled={!!busy}>{busy ? "Envoi en cours…" : `Envoyer ${items.length} élément${items.length > 1 ? "s" : ""}`}</button></div>}
      {busy && <p className="muted" role="status">{busy}</p>}
      {msg && <p className="muted" role="status">{msg}</p>}
      {files.length > 0 && (
        <div className="pf-list">
          {files.map((f) => {
            const k = fileKind(f.mime, f.name, f.is_link);
            return (
              <div className="pf-item" key={f.id}>
                <div className="pf-row">
                  <span className={`pf-ico pf-${k}`} aria-hidden="true">{KIND_ICON[k]}</span>
                  <div className="pf-meta">
                    <b>{f.name}</b>
                    <span className="muted">{KIND_LABEL[k]}{f.size ? ` · ${formatSize(f.size)}` : ""}{f.lesson_id ? ` · ${lessonTitle(f.lesson_id) ?? "Leçon"}` : ""}</span>
                  </div>
                  <span className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                    {k === "pdf" && !f.is_preview && !files.some((x) => x.is_preview && x.name.endsWith(` · ${f.name}`)) && (
                      <button className="btn" onClick={() => makeExtract(f)} disabled={!!busy} title="Crée un PDF avec les premières pages, lisible par tous">Créer un aperçu (premières pages)</button>
                    )}
                    <button className={f.is_preview ? "btn on" : "btn"} onClick={() => togglePreview(f)} title="Un fichier gratuit est lisible entièrement par tous">{f.is_preview ? "✓ Gratuit pour tous" : "Rendre gratuit"}</button>
                    <button className="btn" onClick={() => remove(f)}>Supprimer</button>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** Aperçu gratuit affiché directement sur la page du produit (premières pages d'un ebook, extrait…). */
export function FreePreview({ files }: { files: ProductFile[] }) {
  const previews = files.filter((f) => f.is_preview && !f.is_link && f.path);
  const [cur, setCur] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  const f = previews[cur];
  useEffect(() => {
    setUrl(null);
    if (f) signedUrl(f).then(setUrl);
  }, [f]);
  if (!f) return null;
  const k = fileKind(f.mime, f.name);
  return (
    <section className="panel pd-preview" id="apercu">
      <div className="row"><h2>Aperçu gratuit</h2><span className="spacer" />
        {previews.length > 1 && (
          <select className="field" style={{ width: "auto" }} value={cur} onChange={(e) => setCur(Number(e.target.value))} aria-label="Choisir l'aperçu">
            {previews.map((p, i) => <option key={p.id} value={i}>{p.name}</option>)}
          </select>
        )}
      </div>
      <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>{f.name}. Le reste du contenu est disponible après l'achat.</p>
      {!url ? <p className="muted">Chargement de l'aperçu…</p> : (
        <>
          {k === "pdf" && <iframe src={`${url}#toolbar=0`} title={f.name} />}
          {k === "image" && <img src={url} alt={f.name} style={{ width: "100%", borderRadius: 14 }} />}
          {k === "video" && <video src={url} controls playsInline style={{ width: "100%", borderRadius: 14 }} />}
          {k === "audio" && <audio src={url} controls style={{ width: "100%" }} />}
          {k === "pdf" && <a className="ok-link" style={{ margin: 0 }} href={url} target="_blank" rel="noopener noreferrer">Ouvrir l'aperçu en plein écran →</a>}
        </>
      )}
    </section>
  );
}
