"use client";

import { useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/supabase";
import { useRole } from "@/lib/roles";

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
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<string | null>(null);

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
      owner_id: user.id, title, kind: String(f.get("kind")), price_minor: price, currency: String(f.get("currency")),
      description: String(f.get("description") ?? "").trim() || null,
    }).select("id").single();
    setBusy(false);
    if (error) return setMessage(error.message);
    form.reset();
    setCreated((row as { id: string } | null)?.id ?? null);
    setMessage("Produit enregistré. Ajoutez maintenant ses fichiers (ebook, vidéo, audio…). Il apparaîtra dans la boutique après validation par l'équipe.");
    onCreated?.();
  }

  return (
    <form className="panel cr-form" onSubmit={onSubmit}>
      <h3>Nouveau produit</h3>
      <label>Titre<input name="title" className="field" placeholder="Ex. : Pack de 30 templates" required /></label>
      <div className="acc-two">
        <label>Type<select name="kind" className="field">{PRODUCT_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select></label>
        <label>Prix<div className="row" style={{ gap: 8 }}>
          <input name="price" className="field" type="number" min={0} step={1} placeholder="5000" required style={{ flex: 1 }} />
          <select name="currency" className="field" aria-label="Devise"><option value="XOF">FCFA</option><option value="CDF">CDF</option><option value="USD">USD</option><option value="EUR">EUR</option></select>
        </div></label>
      </div>
      <label>Description<textarea name="description" className="field" rows={3} placeholder="Ce que l'acheteur reçoit." /></label>
      {message && <p role="status" className="muted">{message}</p>}
      {created && <a className="btn primary" href={`/produit/${created}`} style={{ justifySelf: "start" }}>Ajouter les fichiers du produit →</a>}
      <div><button className="btn primary" type="submit" disabled={busy}>Enregistrer le produit</button></div>
    </form>
  );
}
