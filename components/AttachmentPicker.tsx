"use client";

import { useEffect, useRef, useState } from "react";
import { defaultExtract, fileKind, formatSize, isHttpsUrl, isPdf, KIND_ICON, KIND_LABEL, linkName, MAX_FILE, pdfPageCount, type Attachment } from "@/lib/files";

const EXTRACTS = [1, 2, 3, 5, 10];

const PICKS = [
  { id: "video", label: "Vidéo", icon: "▶", accept: "video/*" },
  { id: "audio", label: "Audio", icon: "♪", accept: "audio/*" },
  { id: "ebook", label: "Ebook / PDF", icon: "📖", accept: ".pdf,.epub,application/pdf,application/epub+zip" },
  { id: "image", label: "Image", icon: "🖼", accept: "image/*" },
  { id: "autre", label: "Autre fichier", icon: "📄", accept: "" },
];

let seq = 0;
const key = () => `a${Date.now()}-${seq++}`;

/** Choix des pièces jointes directement dans un formulaire : fichiers (vidéo, audio, ebook, image…) et liens. */
export function AttachmentPicker({ value, onChange, compact = false, title = "Fichiers et liens" }: {
  value: Attachment[]; onChange: (v: Attachment[]) => void; compact?: boolean; title?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const latest = useRef(value);
  useEffect(() => { latest.current = value; }, [value]);

  function pick(accept: string) {
    if (!input.current) return;
    input.current.accept = accept;
    input.current.click();
  }

  function addFiles(list: FileList | null) {
    if (!list?.length) return;
    setErr(null);
    const ok: Attachment[] = [];
    for (const f of Array.from(list)) {
      if (f.size > MAX_FILE) { setErr(`« ${f.name} » dépasse 50 Mo. Pour une longue vidéo, mettez-la sur YouTube (non répertoriée) ou Google Drive et ajoutez le lien.`); continue; }
      ok.push({ key: key(), file: f, name: f.name, preview: false });
    }
    const next = [...value, ...ok];
    latest.current = next;
    onChange(next);
    // PDF : on compte les pages pour proposer un aperçu des premières pages.
    for (const a of ok) {
      if (!a.file || !isPdf(a.file)) continue;
      pdfPageCount(a.file).then((pages) => {
        const cur = latest.current;
        const upd = cur.map((x) => (x.key === a.key ? { ...x, pages: pages ?? 0, extract: defaultExtract(pages) } : x));
        latest.current = upd;
        onChange(upd);
      });
    }
  }

  function addLink() {
    const u = link.trim();
    if (!u) return;
    if (!isHttpsUrl(u)) return setErr("Le lien doit commencer par https://");
    setErr(null);
    onChange([...value, { key: key(), url: u, name: linkName(u), preview: false }]);
    setLink("");
  }

  const update = (k: string, patch: Partial<Attachment>) => onChange(value.map((a) => (a.key === k ? { ...a, ...patch } : a)));

  return (
    <div className={`ap ${compact ? "ap-compact" : ""}`}>
      {!compact && <div className="row"><b>{title}</b><span className="spacer" /><span className="muted">{value.length} élément{value.length > 1 ? "s" : ""}</span></div>}
      <div
        className={`ap-drop ${drag ? "on" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}
      >
        <div className="ap-btns">
          {PICKS.map((p) => (
            <button type="button" key={p.id} className="btn ap-btn" onClick={() => pick(p.accept)}>
              <span aria-hidden="true">{p.icon}</span> {p.label}
            </button>
          ))}
        </div>
        {!compact && <span className="muted ap-hint">ou glissez vos fichiers ici · 50 Mo maximum par fichier</span>}
        <input ref={input} type="file" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
      </div>
      <div className="row ap-link">
        <input className="field" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Ou collez un lien : YouTube, Google Drive, Dropbox…"
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addLink(); } }} aria-label="Lien à joindre" />
        <button type="button" className="btn" onClick={addLink}>🔗 Ajouter le lien</button>
      </div>
      {err && <p className="pay-err">{err}</p>}
      {value.length > 0 && (
        <div className="pf-list">
          {value.map((a) => {
            const k = a.url ? "link" : fileKind(a.file?.type ?? null, a.name);
            return (
              <div className="pf-item" key={a.key}>
                <div className="pf-row">
                  <span className={`pf-ico pf-${k}`} aria-hidden="true">{KIND_ICON[k]}</span>
                  <div className="pf-meta">
                    <b>{a.name}</b>
                    <span className="muted">{KIND_LABEL[k]}{a.file ? ` · ${formatSize(a.file.size)}` : a.url ? ` · ${a.url}` : ""}{a.pages ? ` · ${a.pages} pages` : ""}</span>
                    {a.file && isPdf(a.file) && a.pages !== undefined && (
                      <label className="ap-extract">Aperçu pour les visiteurs :
                        <select className="field" value={a.extract ?? 0} onChange={(e) => update(a.key, { extract: Number(e.target.value) })}>
                          <option value={0}>Aucun aperçu</option>
                          {EXTRACTS.filter((n) => !a.pages || n < a.pages).map((n) => <option key={n} value={n}>{n} première{n > 1 ? "s" : ""} page{n > 1 ? "s" : ""}</option>)}
                        </select>
                      </label>
                    )}
                  </div>
                  <span className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                    <button type="button" className={a.preview ? "btn on" : "btn"} onClick={() => update(a.key, { preview: !a.preview })}
                      title="Un extrait gratuit est visible dans l'aperçu, même sans achat">{a.preview ? "✓ Extrait gratuit" : "Rendre gratuit"}</button>
                    <button type="button" className="btn" onClick={() => onChange(value.filter((x) => x.key !== a.key))} aria-label={`Retirer ${a.name}`}>✕</button>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
