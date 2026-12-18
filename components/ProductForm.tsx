"use client";

import { useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/supabase";
import { useCan, useRole } from "@/lib/roles";
import { saveAttachments, type Attachment } from "@/lib/files";
import { AttachmentPicker } from "@/components/AttachmentPicker";

export const PRODUCT_KINDS = [
  { id: "digital", label: "Fichier" },
  { id: "ebook", label: "Ebook" },
  { id: "template", label: "Template" },
  { id: "licence", label: "Licence" },
  { id: "bundle", label: "Bundle" },
  { id: "service", label: "Coaching / service" },
];

// Ajout d'un produit par le créateur connecté. Prix en unités entières de la devise choisie.
// Le produit est enregistré en brouillon ; l'équipe Okours le publie dans la boutique.
export function ProductForm({ onCreated }: { onCreated?: () => void }) {
  const { user } = useRole();
  const isStaff = useCan("moderateur");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<string | null>(null);
  const [items, setItems] = useState<Attachment[]>([]);
  const [step, setStep] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const supabase = getSupabase();
    if (!supabase || !user) return;
    const f = new FormData(form);
    const title = String(f.get("title") ?? "").trim();
    const price = Number(f.get("price"));
    if (!title || !Number.isInteger(price) || price < 0) return setMessage("Titre et prix entier requis.");
    setBusy(true);
    const { data: row, error } = await supabase.from("products").insert({
      published: isStaff, owner_id: user.id, title, kind: String(f.get("kind")), price_minor: price, currency: String(f.get("currency")),
      description: String(f.get("description") ?? "").trim() || null,
    }).select("id").single();
    if (error || !row) { setBusy(false); return setMessage(error?.message ?? "Création impossible."); }
    const id = (row as { id: string }).id;
    const errors = items.length ? await saveAttachments(supabase, user.id, id, items, null, 1, setStep) : [];
    setBusy(false); setStep(null);
    form.reset();
    setItems([]);
    setCreated(id);
    const n = items.length - errors.length;
    setMessage(errors.length
      ? `Produit enregistré, mais ${errors.length} pièce(s) jointe(s) n'ont pas pu être envoyées : ${errors.join(" · ")}`
      : `Produit enregistré${n ? ` avec ${n} pièce${n > 1 ? "s" : ""} jointe${n > 1 ? "s" : ""}` : ""}. ${isStaff ? "Il est publié dans votre boutique." : "Il apparaîtra dans la boutique après validation par l'équipe."}`);
    onCreated?.();
  }

  return (
    <form className="panel cr-form" onSubmit={onSubmit}>
      <h3>Nouveau produit</h3>
      <label>Titre<input name="title" className="field" placeholder="Ex. : Pack de 30 templates" required /></label>
      <label>Type<select name="kind" className="field">{PRODUCT_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select></label>
      <label>Prix (0 = gratuit)<div className="price-row">
        <input name="price" className="field" type="number" inputMode="numeric" min={0} step={1} placeholder="Ex. : 5000" required />
        <select name="currency" className="field" aria-label="Devise"><option value="XOF">FCFA</option><option value="CDF">CDF</option><option value="USD">USD</option><option value="EUR">EUR</option></select>
      </div></label>
      <label>Description<textarea name="description" className="field" rows={3} placeholder="Ce que l'acheteur reçoit." /></label>
      <AttachmentPicker value={items} onChange={setItems} title="Ce que l'acheteur reçoit : fichiers et liens" />
      {step && <p role="status" className="muted">{step}</p>}
      {message && <p role="status" className="muted">{message}</p>}
      {created && <a className="btn" href={`/produit/${created}`} style={{ justifySelf: "start" }}>Voir l'aperçu du produit →</a>}
      <div><button className="btn primary" type="submit" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer le produit"}</button></div>
    </form>
  );
}
