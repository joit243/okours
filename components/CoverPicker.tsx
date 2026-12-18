"use client";

import { useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { useRole } from "@/lib/roles";

/** Réduit l'image (1600 px max, JPEG) pour un affichage rapide et rester sous 2 Mo. */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  for (const q of [0.86, 0.75, 0.6]) {
    const b = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
    if (b && b.size < 1.9 * 1024 * 1024) return b;
  }
  throw new Error("Image trop lourde, même réduite.");
}

/** Vignette d'un produit ou d'un cours : l'image qui donne envie d'acheter. */
export function CoverPicker({ value, onChange, label = "Vignette (image de présentation)" }: { value: string | null; onChange: (url: string | null) => void; label?: string }) {
  const { user } = useRole();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function pick(file: File | undefined) {
    if (!file || !user) return;
    if (!file.type.startsWith("image/")) return setErr("Choisissez une image (JPG, PNG ou WebP).");
    setErr(null); setBusy(true);
    try {
      const blob = await shrink(file);
      const c = getSupabase()!;
      const path = `${user.id}/vignette-${Date.now()}.jpg`;
      const { error } = await c.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg" });
      if (error) throw new Error(error.message);
      onChange(c.storage.from("avatars").getPublicUrl(path).data.publicUrl);
    } catch (e) {
      setErr(`Envoi de la vignette impossible : ${(e as Error).message}`);
    } finally { setBusy(false); }
  }

  return (
    <div className="cv">
      <span className="cv-label">{label}</span>
      <div className="cv-box">
        {value ? <img src={value} alt="Vignette" className="cv-img" /> : (
          <div className="cv-empty">
            <span aria-hidden="true">🖼</span>
            <b>Ajoutez une belle image</b>
            <span className="muted">Format paysage conseillé (1280 × 720). C'est ce que les clients voient en premier.</span>
          </div>
        )}
        <div className="cv-actions">
          <label className="btn primary">
            {busy ? "Envoi…" : value ? "Changer l'image" : "Choisir une image"}
            <input type="file" accept="image/png,image/jpeg,image/webp" hidden disabled={busy} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {value && <button type="button" className="btn" onClick={() => onChange(null)}>Retirer</button>}
        </div>
      </div>
      {err && <p className="pay-err">{err}</p>}
    </div>
  );
}
