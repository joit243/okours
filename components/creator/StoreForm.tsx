"use client";

import { useEffect, useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/supabase";
import { useRole } from "@/lib/roles";

type Store = { id: string; name: string; slug: string; description: string | null };
const slugify = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

/** Créer ou modifier sa boutique (une par créateur). */
export function StoreForm() {
  const { user } = useRole();
  const [store, setStore] = useState<Store | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [desc, setDesc] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    getSupabase()?.from("stores").select("id, name, slug, description").eq("owner_id", user.id).maybeSingle().then(({ data }) => {
      if (!data) return;
      setStore(data as Store); setName(data.name); setSlug(data.slug); setDesc(data.description ?? "");
    });
  }, [user]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    const s = slugify(slug || name);
    if (name.trim().length < 2 || s.length < 2) return setMsg("Donnez un nom à votre boutique (2 caractères minimum).");
    setBusy(true);
    const c = getSupabase()!;
    const row = { name: name.trim(), slug: s, description: desc.trim() || null };
    const { data, error } = store
      ? await c.from("stores").update(row).eq("id", store.id).select("id, name, slug, description").single()
      : await c.from("stores").insert({ ...row, owner_id: user.id }).select("id, name, slug, description").single();
    setBusy(false);
    if (error) return setMsg(error.code === "23505" ? "Cette adresse est déjà prise, choisissez-en une autre." : error.message);
    setStore(data as Store); setSlug(s);
    setMsg(store ? "Boutique mise à jour." : "Votre boutique est créée.");
  }

  return (
    <form className="panel cr-form" onSubmit={submit}>
      <div className="row"><h3>{store ? "Ma boutique" : "Créer ma boutique"}</h3>{store && <span className="tag">Ouverte</span>}</div>
      <label>Nom de la boutique<input className="field" value={name} onChange={(e) => { setName(e.target.value); if (!store) setSlug(slugify(e.target.value)); }} placeholder="Ex. : Studio Awa" /></label>
      <label>Adresse<div className="cr-slug"><span>okours…/boutique/</span><input className="field" value={slug} onChange={(e) => setSlug(slugify(e.target.value))} aria-label="Adresse de la boutique" /></div></label>
      <label>Description<textarea className="field" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Ce que vous vendez, pour qui." /></label>
      {msg && <p role="status" className="muted">{msg}</p>}
      <div><button className="btn primary" type="submit" disabled={busy}>{store ? "Enregistrer" : "Ouvrir ma boutique"}</button></div>
    </form>
  );
}
