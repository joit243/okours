"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/supabase";
import { useRole } from "@/lib/roles";
import { ACCENTS, initials, PAYMENT_METHODS, STORE_FIELDS, type Store } from "@/lib/stores";

const slugify = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

/** Créer ou modifier sa boutique (une par créateur) : présentation, logo, couleur, paiements, contact. */
export function StoreForm() {
  const { user } = useRole();
  const [store, setStore] = useState<Store | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [tagline, setTagline] = useState("");
  const [desc, setDesc] = useState("");
  const [accent, setAccent] = useState(ACCENTS[0]);
  const [logo, setLogo] = useState<string | null>(null);
  const [methods, setMethods] = useState<string[]>(["mobile_money", "carte"]);
  const [whatsapp, setWhatsapp] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    getSupabase()?.from("stores").select(STORE_FIELDS).eq("owner_id", user.id).maybeSingle().then(({ data }) => {
      if (!data) return;
      const s = data as Store;
      setStore(s); setName(s.name); setSlug(s.slug); setDesc(s.description ?? ""); setTagline(s.tagline ?? "");
      setAccent(s.accent || ACCENTS[0]); setLogo(s.logo_url); setMethods(s.payment_methods ?? []); setWhatsapp(s.whatsapp ?? "");
    });
  }, [user]);

  async function upload(file: File) {
    if (!user) return;
    if (file.size > 2 * 1024 * 1024) return setMsg("Logo trop lourd : 2 Mo maximum.");
    const c = getSupabase()!;
    const path = `${user.id}/boutique-${Date.now()}.${file.name.split(".").pop()?.toLowerCase() || "png"}`;
    const { error } = await c.storage.from("avatars").upload(path, file, { upsert: true, contentType: file.type });
    if (error) return setMsg(`Envoi du logo impossible : ${error.message}`);
    setLogo(c.storage.from("avatars").getPublicUrl(path).data.publicUrl);
    setMsg("Logo prêt : cliquez sur Enregistrer.");
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    const s = slugify(slug || name);
    if (name.trim().length < 2 || s.length < 2) return setMsg("Donnez un nom à votre boutique (2 caractères minimum).");
    const wa = whatsapp.replace(/\D/g, "");
    if (wa && (wa.length < 6 || wa.length > 15)) return setMsg("Numéro WhatsApp invalide : indicatif pays compris, chiffres uniquement (ex. 243812345678).");
    setBusy(true);
    const c = getSupabase()!;
    const row = {
      name: name.trim(), slug: s, description: desc.trim() || null, tagline: tagline.trim().slice(0, 120) || null,
      accent, logo_url: logo, payment_methods: methods, whatsapp: wa || null,
    };
    const { data, error } = store
      ? await c.from("stores").update(row).eq("id", store.id).select(STORE_FIELDS).single()
      : await c.from("stores").insert({ ...row, owner_id: user.id }).select(STORE_FIELDS).single();
    setBusy(false);
    if (error) return setMsg(error.code === "23505" ? "Cette adresse est déjà prise, choisissez-en une autre." : error.message);
    setStore(data as Store); setSlug(s);
    setMsg(store ? "Boutique mise à jour." : "Votre boutique est créée.");
  }

  const toggle = (id: string) => setMethods((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));

  return (
    <form className="panel cr-form" onSubmit={submit}>
      <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
        <h3>{store ? "Modifier ma boutique" : "Créer ma boutique"}</h3>
        {store && <span className={store.status === "fermee" ? "role-warn" : "tag"}>{store.status === "fermee" ? "Fermée par l'administrateur" : "Ouverte"}</span>}
        <span className="spacer" />
        {store && <Link className="btn" href={`/boutique/${store.slug}`}>Voir ma vitrine →</Link>}
      </div>

      {store && (() => {
        const missing = [!logo && "le logo", !tagline.trim() && "le slogan", !desc.trim() && "la présentation", !whatsapp.trim() && "le WhatsApp"].filter(Boolean);
        return missing.length ? <p className="role-warn" style={{ padding: "8px 12px" }}>À compléter : {missing.join(", ")}. Modifiez les champs ci-dessous puis cliquez sur Enregistrer.</p>
          : <p className="sub-ok">Votre vitrine est complète. Vous pouvez la modifier à tout moment.</p>;
      })()}

      <div className="st-preview" style={{ ["--st" as string]: accent }}>
        <div className="st-preview-cover" />
        <div className="st-preview-id">
          {logo ? <img src={logo} alt="" className="st-logo" /> : <span className="st-logo st-logo-txt">{initials(name || "Ma boutique")}</span>}
          <div><b>{name || "Nom de la boutique"}</b><p className="muted">{tagline || "Votre slogan en une phrase"}</p></div>
        </div>
      </div>

      <label>Nom de la boutique<input className="field" value={name} onChange={(e) => { setName(e.target.value); if (!store) setSlug(slugify(e.target.value)); }} placeholder="Ex. : Studio Awa" /></label>
      <label>Slogan<input className="field" maxLength={120} value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="Ex. : Templates et formations pour créateurs" /></label>
      <label>Adresse<div className="cr-slug"><span>okours…/boutique/</span><input className="field" value={slug} onChange={(e) => setSlug(slugify(e.target.value))} aria-label="Adresse de la boutique" /></div></label>
      <label>Présentation<textarea className="field" rows={4} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Qui vous êtes, ce que vous vendez, pour qui." /></label>

      <div className="st-form-row">
        <label>Logo<input className="field" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} /></label>
        <fieldset className="st-colors">
          <legend>Couleur de la boutique</legend>
          {ACCENTS.map((c) => (
            <button type="button" key={c} className={accent === c ? "st-color on" : "st-color"} style={{ background: c }} aria-label={`Couleur ${c}`} aria-pressed={accent === c} onClick={() => setAccent(c)} />
          ))}
        </fieldset>
      </div>

      <fieldset className="st-methods">
        <legend>Moyens de paiement acceptés</legend>
        {PAYMENT_METHODS.map((m) => (
          <label key={m.id} className="st-method">
            <input type="checkbox" checked={methods.includes(m.id)} onChange={() => toggle(m.id)} />
            <span><b>{m.label}</b><small className="muted">{m.detail}</small></span>
          </label>
        ))}
      </fieldset>

      <label>WhatsApp du service client (facultatif)<input className="field" inputMode="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="Ex. : 243812345678" /></label>

      {msg && <p role="status" className="muted">{msg}</p>}
      <div><button className="btn primary" type="submit" disabled={busy}>{busy ? "Enregistrement…" : store ? "Enregistrer les modifications" : "Ouvrir ma boutique"}</button></div>
    </form>
  );
}
