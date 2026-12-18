/** Pièces jointes des produits et cours (stockage privé « fichiers »). */
export type ProductFile = { id: string; product_id: string; lesson_id: string | null; name: string; path: string | null; mime: string | null; size: number | null; is_preview: boolean; position: number; is_link: boolean };
export const FILE_FIELDS = "id, product_id, lesson_id, name, path, mime, size, is_preview, position, is_link";
export const MAX_FILE = 50 * 1024 * 1024;

export type FileKind = "video" | "audio" | "pdf" | "image" | "archive" | "document" | "link";
export function fileKind(mime: string | null, name = "", isLink = false): FileKind {
  if (isLink) return "link";
  const m = mime ?? "";
  if (m.startsWith("video/")) return "video";
  if (m.startsWith("audio/")) return "audio";
  if (m === "application/pdf" || /\.pdf$/i.test(name)) return "pdf";
  if (m.startsWith("image/")) return "image";
  if (/zip|rar|7z|tar/.test(m) || /\.(zip|rar|7z)$/i.test(name)) return "archive";
  return "document";
}

export const KIND_LABEL: Record<FileKind, string> = {
  video: "Vidéo", audio: "Audio", pdf: "Ebook / PDF", image: "Image", archive: "Archive", document: "Fichier", link: "Lien",
};
export const KIND_ICON: Record<FileKind, string> = {
  video: "▶", audio: "♪", pdf: "📖", image: "🖼", archive: "🗂", document: "📄", link: "🔗",
};

export function formatSize(n: number | null): string {
  if (!n) return "";
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} Ko`;
  return `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} Mo`;
}

export const safeName = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9._-]+/g, "-").slice(-120);

/** Pièce jointe préparée dans un formulaire, envoyée une fois le produit enregistré. */
export type Attachment = { key: string; file?: File; url?: string; name: string; preview: boolean; pages?: number; extract?: number };

export const isPdf = (f: { type?: string | null; name: string }) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);

/** Nombre de pages d'un PDF (null si illisible, par exemple protégé par mot de passe). */
export async function pdfPageCount(file: Blob): Promise<number | null> {
  try {
    const { PDFDocument } = await import("pdf-lib");
    const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
    return doc.getPageCount();
  } catch { return null; }
}

/** Fabrique un extrait PDF avec les premières pages : c'est ce fichier-là, et lui seul, que voient les visiteurs. */
export async function pdfExtract(file: Blob, pages: number): Promise<Blob | null> {
  try {
    const { PDFDocument } = await import("pdf-lib");
    const src = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
    const n = Math.min(pages, src.getPageCount());
    const out = await PDFDocument.create();
    const copied = await out.copyPages(src, Array.from({ length: n }, (_, i) => i));
    copied.forEach((pg) => out.addPage(pg));
    const bytes = await out.save();
    return new Blob([bytes as BlobPart], { type: "application/pdf" });
  } catch { return null; }
}

/** Par défaut : aperçu de 3 pages pour un document long, aucun pour un document court (il serait presque entier). */
export const defaultExtract = (pages: number | null) => (pages && pages >= 8 ? 3 : pages && pages >= 5 ? 1 : 0);

export const isHttpsUrl = (u: string) => /^https:\/\/\S+$/.test(u.trim()) && u.trim().length <= 2000;

export function linkName(u: string): string {
  try {
    const h = new URL(u).hostname.replace(/^www\./, "");
    if (/youtube|youtu\.be/.test(h)) return "Vidéo YouTube";
    if (/vimeo/.test(h)) return "Vidéo Vimeo";
    if (/drive\.google|docs\.google/.test(h)) return "Google Drive";
    if (/dropbox/.test(h)) return "Dropbox";
    return h;
  } catch { return "Lien"; }
}

type Db = ReturnType<typeof import("@/lib/supabase").getSupabase>;

/**
 * Envoi direct vers le stockage avec suivi de la progression (pourcentage),
 * pour que le créateur voie que son fichier part bien, même s'il est lourd.
 */
export async function uploadWithProgress(c: NonNullable<Db>, bucket: string, path: string, file: File, onProgress?: (pct: number) => void): Promise<string | null> {
  const { data } = await c.auth.getSession();
  const token = data.session?.access_token;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !base || !key) return "Session expirée : reconnectez-vous puis réessayez.";
  const url = `${base}/storage/v1/object/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`;
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", key);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100)); };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve(null);
      let m = `erreur ${xhr.status}`;
      try { const j = JSON.parse(xhr.responseText); m = j.message || j.error || m; } catch { /* réponse non JSON */ }
      resolve(m);
    };
    xhr.onerror = () => resolve("connexion interrompue pendant l'envoi. Vérifiez votre connexion et réessayez.");
    xhr.send(file);
  });
}

/** Envoie les pièces jointes d'un produit (ou d'une leçon). Renvoie les erreurs, une par pièce ratée. */
export async function saveAttachments(c: NonNullable<Db>, ownerId: string, productId: string, items: Attachment[],
  lessonId: string | null = null, startPosition = 1, onStep?: (label: string) => void): Promise<string[]> {
  const errors: string[] = [];
  let pos = startPosition;
  const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
  if (typeof window !== "undefined") window.addEventListener("beforeunload", h);
  try {
    for (const a of items) {
      if (a.url) {
        const { error } = await c.from("product_files").insert({
          product_id: productId, lesson_id: lessonId, name: a.name.slice(0, 200), url: a.url.trim(), is_preview: a.preview, position: pos,
        });
        if (error) errors.push(`${a.name} : ${error.message}`); else pos++;
        continue;
      }
      const file = a.file!;
      if (file.size > MAX_FILE) { errors.push(`« ${file.name} » dépasse 50 Mo (mettez plutôt un lien YouTube ou Drive).`); continue; }
      onStep?.(`Envoi de « ${file.name} »… 0 % · ne fermez pas la page`);
      const path = `${ownerId}/${productId}/${Date.now()}-${safeName(file.name)}`;
      const err = await uploadWithProgress(c, "fichiers", path, file, (pct) => onStep?.(`Envoi de « ${file.name} »… ${pct} % · ne fermez pas la page`));
      if (err) { errors.push(`« ${file.name} » : ${err}`); continue; }
      const ins = await c.from("product_files").insert({
        product_id: productId, lesson_id: lessonId, name: file.name.slice(0, 200), path,
        mime: file.type || null, size: file.size, is_preview: a.preview, position: pos,
      });
      if (ins.error) { await c.storage.from("fichiers").remove([path]); errors.push(`« ${file.name} » : ${ins.error.message}`); continue; }
      pos++;
      if (a.extract && a.extract > 0 && isPdf(file)) {
        onStep?.(`Préparation de l'aperçu de « ${file.name} »…`);
        const err2 = await saveExtract(c, ownerId, productId, file, file.name, a.extract, lessonId, pos);
        if (err2) errors.push(`Aperçu de « ${file.name} » : ${err2}`); else pos++;
      }
    }
  } finally {
    if (typeof window !== "undefined") window.removeEventListener("beforeunload", h);
  }
  return errors;
}

/** Envoie l'extrait (premières pages) d'un PDF comme fichier « extrait gratuit », visible de tous. */
export async function saveExtract(c: NonNullable<Db>, ownerId: string, productId: string, source: Blob, name: string, pages: number,
  lessonId: string | null, position: number): Promise<string | null> {
  const blob = await pdfExtract(source, pages);
  if (!blob) return "PDF illisible (protégé ?), aperçu impossible.";
  const label = `Aperçu gratuit · ${pages} première${pages > 1 ? "s" : ""} page${pages > 1 ? "s" : ""} · ${name}`.slice(0, 200);
  const path = `${ownerId}/${productId}/${Date.now()}-apercu-${safeName(name)}`;
  const up = await c.storage.from("fichiers").upload(path, blob, { contentType: "application/pdf" });
  if (up.error) return up.error.message;
  const ins = await c.from("product_files").insert({
    product_id: productId, lesson_id: lessonId, name: label, path, mime: "application/pdf", size: blob.size, is_preview: true, position,
  });
  if (ins.error) { await c.storage.from("fichiers").remove([path]); return ins.error.message; }
  return null;
}
