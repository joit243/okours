/** Pièces jointes des produits et cours (stockage privé « fichiers »). */
export type ProductFile = { id: string; product_id: string; lesson_id: string | null; name: string; path: string; mime: string | null; size: number | null; is_preview: boolean; position: number };
export const FILE_FIELDS = "id, product_id, lesson_id, name, path, mime, size, is_preview, position";
export const MAX_FILE = 50 * 1024 * 1024;

export function fileKind(mime: string | null, name = ""): "video" | "audio" | "pdf" | "image" | "archive" | "document" {
  const m = mime ?? "";
  if (m.startsWith("video/")) return "video";
  if (m.startsWith("audio/")) return "audio";
  if (m === "application/pdf" || /\.pdf$/i.test(name)) return "pdf";
  if (m.startsWith("image/")) return "image";
  if (/zip|rar|7z|tar/.test(m) || /\.(zip|rar|7z)$/i.test(name)) return "archive";
  return "document";
}

export const KIND_LABEL: Record<ReturnType<typeof fileKind>, string> = {
  video: "Vidéo", audio: "Audio", pdf: "Ebook / PDF", image: "Image", archive: "Archive", document: "Fichier",
};
export const KIND_ICON: Record<ReturnType<typeof fileKind>, string> = {
  video: "▶", audio: "♪", pdf: "📖", image: "🖼", archive: "🗂", document: "📄",
};

export function formatSize(n: number | null): string {
  if (!n) return "";
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} Ko`;
  return `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} Mo`;
}

export const safeName = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9._-]+/g, "-").slice(-120);
