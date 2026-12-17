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
export type Attachment = { key: string; file?: File; url?: string; name: string; preview: boolean };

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

/** Envoie les pièces jointes d'un produit (ou d'une leçon). Renvoie les erreurs, une par pièce ratée. */
export async function saveAttachments(c: NonNullable<Db>, ownerId: string, productId: string, items: Attachment[],
  lessonId: string | null = null, startPosition = 1, onStep?: (label: string) => void): Promise<string[]> {
  const errors: string[] = [];
  let pos = startPosition;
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
    onStep?.(`Envoi de « ${file.name} »…`);
    const path = `${ownerId}/${productId}/${Date.now()}-${safeName(file.name)}`;
    const up = await c.storage.from("fichiers").upload(path, file, { contentType: file.type || undefined });
    if (up.error) { errors.push(`« ${file.name} » : ${up.error.message}`); continue; }
    const ins = await c.from("product_files").insert({
      product_id: productId, lesson_id: lessonId, name: file.name.slice(0, 200), path,
      mime: file.type || null, size: file.size, is_preview: a.preview, position: pos,
    });
    if (ins.error) { await c.storage.from("fichiers").remove([path]); errors.push(`« ${file.name} » : ${ins.error.message}`); continue; }
    pos++;
  }
  return errors;
}
