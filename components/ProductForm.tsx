"use client";

import { useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/supabase";
import { useSessionUser } from "@/lib/session";

// Ajout d'un produit par le créateur connecté. Le prix est en unités entières de la devise choisie.
export function ProductForm() {
  const { user, loading } = useSessionUser();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading) return null;
  if (!user) return <p className="muted">Connectez-vous pour publier un produit.</p>;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const supabase = getSupabase();
    if (!supabase || !user) return;
    const f = new FormData(e.currentTarget);
    const title = String(f.get("title") ?? "").trim();
    const kind = String(f.get("kind") ?? "digital");
    const price = Number(f.get("price"));
    const currency = String(f.get("currency") ?? "XOF");
    if (!title || !Number.isInteger(price) || price < 0) return setMessage("Titre et prix entier requis.");

    setBusy(true);
    const { error } = await supabase.from("products").insert({
      owner_id: user.id, title, kind, price_minor: price, currency, published: false,
    });
    setBusy(false);
    if (error) return setMessage(error.message);
    e.currentTarget.reset();
    setMessage("Produit enregistré en brouillon.");
  }

  return (
    <form className="panel" onSubmit={onSubmit} style={{ display: "grid", gap: 12, maxWidth: 520 }}>
      <h3>Nouveau produit</h3>
      <input name="title" className="field" placeholder="Titre" required />
      <div className="row" style={{ gap: 8 }}>
        <select name="kind" className="field" aria-label="Type">
          <option value="digital">Digital</option>
          <option value="ebook">Ebook</option>
          <option value="service">Service</option>
          <option value="course">Cours</option>
        </select>
        <input name="price" className="field" type="number" min={0} step={1} placeholder="Prix" required aria-label="Prix" />
        <select name="currency" className="field" aria-label="Devise">
          <option value="XOF">FCFA (XOF)</option>
          <option value="USD">USD</option>
        </select>
      </div>
      {message && <p role="status" className="muted">{message}</p>}
      <div><button className="btn primary" type="submit" disabled={busy}>Enregistrer en brouillon</button></div>
    </form>
  );
}
