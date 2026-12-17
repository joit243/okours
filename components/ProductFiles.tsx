"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { FILE_FIELDS, fileKind, formatSize, KIND_ICON, KIND_LABEL, MAX_FILE, safeName, type ProductFile } from "@/lib/files";

const db = () => getSupabase()!;

/** Ouvre un fichier privé : lien signé valable 10 minutes (la base vérifie le droit d'accès). */
async function signedUrl(path: string): Promise<string | null> {
  const { data } = await db().storage.from("fichiers").createSignedUrl(path, 600);
  return data?.signedUrl ?? null;
}

/** Liste des fichiers d'un produit, avec lecture intégrée (vidéo, audio, PDF) pour qui y a accès. */
export function ProductFileList({ files, access, empty }: { files: ProductFile[]; access: boolean; empty?: string }) {
  const [open, setOpen] = useState<{ id: string; url: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  if (files.length === 0) return empty ? <div className="empty">{empty}</div> : null;

  async function show(f: ProductFile, download = false) {
    setErr(null);
    const url = await signedUrl(f.path);
    if (!url) return setErr("Ouverture impossible : vérifiez que vous avez bien accès à ce produit.");
    if (download) { window.open(url, "_blank", "noopener"); return; }
    setOpen(open?.id === f.id ? null : { id: f.id, url });
  }

  return (
    <div className="pf-list">
      {err && <p className="pay-err">{err}</p>}
      {files.map((f) => {
        const k = fileKind(f.mime, f.name);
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
                  {playable && <button className="btn" onClick={() => show(f)}>{open?.id === f.id ? "Fermer" : k === "pdf" ? "Lire" : k === "image" ? "Voir" : "Écouter / regarder"}</button>}
                  <button className="btn" onClick={() => show(f, true)}>Télécharger</button>
                </span>
              ) : <span className="pf-lock" title="Disponible après l'achat">🔒 Après l'achat</span>}
            </div>
            {open?.id === f.id && (
              <div className="pf-player">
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
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await db().from("product_files").select(FILE_FIELDS).eq("product_id", productId).order("position");
    setFiles((data ?? []) as ProductFile[]);
  }, [productId]);
  useEffect(() => { load(); }, [load]);

  async function upload(list: FileList | null) {
    if (!list?.length) return;
    setMsg(null);
    let ok = 0;
    for (const file of Array.from(list)) {
      if (file.size > MAX_FILE) { setMsg(`« ${file.name} » dépasse 50 Mo : compressez-le ou découpez-le.`); continue; }
      setBusy(`Envoi de « ${file.name} »…`);
      const path = `${ownerId}/${productId}/${Date.now()}-${safeName(file.name)}`;
      const up = await db().storage.from("fichiers").upload(path, file, { contentType: file.type || undefined });
      if (up.error) { setMsg(`Envoi impossible pour « ${file.name} » : ${up.error.message}`); continue; }
      const ins = await db().from("product_files").insert({
        product_id: productId, lesson_id: lesson || null, name: file.name.slice(0, 200), path,
        mime: file.type || null, size: file.size, is_preview: preview, position: files.length + ok + 1,
      });
      if (ins.error) { await db().storage.from("fichiers").remove([path]); setMsg(ins.error.message); continue; }
      ok++;
    }
    setBusy(null);
    if (ok) setMsg(`${ok} fichier${ok > 1 ? "s" : ""} ajouté${ok > 1 ? "s" : ""}.`);
    load(); onChange?.();
  }

  async function remove(f: ProductFile) {
    await db().storage.from("fichiers").remove([f.path]);
    const { error } = await db().from("product_files").delete().eq("id", f.id);
    setMsg(error ? error.message : "Fichier supprimé.");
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
      <p className="muted" style={{ fontSize: 13.5 }}>Vidéo, audio, ebook, PDF, images, archives… 50 Mo maximum par fichier. Les fichiers sont privés : seuls les acheteurs y accèdent, sauf ceux que vous marquez comme extrait gratuit.</p>
      <div className="pf-upload">
        {lessons.length > 0 && (
          <label>Rattacher à<select className="field" value={lesson} onChange={(e) => setLesson(e.target.value)}>
            <option value="">Tout le produit</option>
            {lessons.map((l, i) => <option key={l.id} value={l.id}>Leçon {i + 1} · {l.title}</option>)}
          </select></label>
        )}
        <label className="pf-check"><input type="checkbox" checked={preview} onChange={(e) => setPreview(e.target.checked)} /> Extrait gratuit (visible dans l'aperçu)</label>
        <label className="btn primary pf-pick">
          {busy ? "Envoi en cours…" : "+ Ajouter des fichiers"}
          <input type="file" multiple hidden disabled={!!busy} onChange={(e) => { upload(e.target.files); e.target.value = ""; }} />
        </label>
      </div>
      {busy && <p className="muted" role="status">{busy}</p>}
      {msg && <p className="muted" role="status">{msg}</p>}
      {files.length > 0 && (
        <div className="pf-list">
          {files.map((f) => {
            const k = fileKind(f.mime, f.name);
            return (
              <div className="pf-item" key={f.id}>
                <div className="pf-row">
                  <span className={`pf-ico pf-${k}`} aria-hidden="true">{KIND_ICON[k]}</span>
                  <div className="pf-meta">
                    <b>{f.name}</b>
                    <span className="muted">{KIND_LABEL[k]} · {formatSize(f.size)}{f.lesson_id ? ` · ${lessonTitle(f.lesson_id) ?? "Leçon"}` : ""}</span>
                  </div>
                  <span className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                    <button className={f.is_preview ? "btn on" : "btn"} onClick={() => togglePreview(f)}>{f.is_preview ? "✓ Extrait gratuit" : "Rendre gratuit"}</button>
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
