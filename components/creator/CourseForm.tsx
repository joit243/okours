"use client";

import { useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/supabase";
import { useCan, useRole } from "@/lib/roles";
import { saveAttachments, type Attachment } from "@/lib/files";
import { AttachmentPicker } from "@/components/AttachmentPicker";

type Lesson = { title: string; content: string; video_url: string; items: Attachment[] };
const empty = (): Lesson => ({ title: "", content: "", video_url: "", items: [] });

/** Création d'un cours avec ses leçons. Enregistré en brouillon, publié par l'équipe. */
export function CourseForm({ onCreated }: { onCreated?: () => void }) {
  const { user } = useRole();
  const isStaff = useCan("moderateur");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [price, setPrice] = useState("0");
  const [currency, setCurrency] = useState("XOF");
  const [lessons, setLessons] = useState<Lesson[]>([empty()]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<string | null>(null);
  const [courseItems, setCourseItems] = useState<Attachment[]>([]);
  const [step, setStep] = useState<string | null>(null);

  const setItems = (i: number, v: Attachment[]) => setLessons(lessons.map((l, j) => (j === i ? { ...l, items: v } : l)));
  const set = (i: number, k: "title" | "content" | "video_url", v: string) => setLessons(lessons.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= lessons.length) return;
    const l = [...lessons]; [l[i], l[j]] = [l[j], l[i]]; setLessons(l);
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    const p = Number(price);
    const filled = lessons.filter((l) => l.title.trim());
    if (!title.trim()) return setMsg("Donnez un titre au cours.");
    if (!Number.isInteger(p) || p < 0) return setMsg("Le prix doit être un nombre entier (0 pour un cours gratuit).");
    if (filled.length === 0) return setMsg("Ajoutez au moins une leçon avec un titre.");
    if (filled.some((l) => l.video_url && !/^https:\/\//.test(l.video_url))) return setMsg("Les liens vidéo doivent commencer par https://");
    if (lessons.some((l) => !l.title.trim() && l.items.length)) return setMsg("Donnez un titre à chaque leçon qui a des fichiers.");
    setBusy(true);
    const c = getSupabase()!;
    const { data, error } = await c.from("products").insert({
      published: isStaff, owner_id: user.id, title: title.trim(), kind: "course", price_minor: p, currency, description: desc.trim() || null,
    }).select("id").single();
    if (error || !data) { setBusy(false); return setMsg(error?.message ?? "Création impossible."); }
    const { data: rows, error: e2 } = await c.from("lessons").insert(filled.map((l, i) => ({
      product_id: data.id, position: i + 1, title: l.title.trim(), content: l.content.trim() || null, video_url: l.video_url.trim() || null,
    }))).select("id, position");
    if (e2 || !rows) { setBusy(false); return setMsg(`Cours créé, mais les leçons n'ont pas été enregistrées : ${e2?.message ?? ""}`); }
    const errors: string[] = [];
    let pos = 1;
    for (const [i, l] of filled.entries()) {
      const lessonId = (rows as { id: string; position: number }[]).find((r) => r.position === i + 1)?.id ?? null;
      if (l.items.length) errors.push(...await saveAttachments(c, user.id, data.id, l.items, lessonId, pos, setStep));
      pos += l.items.length;
    }
    if (courseItems.length) errors.push(...await saveAttachments(c, user.id, data.id, courseItems, null, pos, setStep));
    const total = filled.reduce((n, l) => n + l.items.length, 0) + courseItems.length - errors.length;
    setBusy(false); setStep(null);
    setTitle(""); setDesc(""); setPrice("0"); setLessons([empty()]); setCourseItems([]);
    setCreated(data.id);
    setMsg(errors.length
      ? `Cours enregistré, mais ${errors.length} pièce(s) jointe(s) n'ont pas pu être envoyées : ${errors.join(" · ")}`
      : `Cours enregistré avec ${filled.length} leçon${filled.length > 1 ? "s" : ""}${total ? ` et ${total} pièce${total > 1 ? "s" : ""} jointe${total > 1 ? "s" : ""}` : ""}. ${isStaff ? "Il est publié dans votre boutique." : "Il sera visible après validation par l'équipe."}`);
    onCreated?.();
  }

  return (
    <form className="panel cr-form" onSubmit={submit}>
      <h3>Nouveau cours</h3>
      <label>Titre du cours<input className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. : Monter ses vidéos au smartphone" /></label>
      <label>Description<textarea className="field" rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Ce que l'élève saura faire à la fin." /></label>
      <label>Prix (0 = gratuit)<div className="price-row">
        <input className="field" type="number" inputMode="numeric" min={0} step={1} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Ex. : 15000" />
        <select className="field" value={currency} onChange={(e) => setCurrency(e.target.value)} aria-label="Devise"><option value="XOF">FCFA</option><option value="CDF">CDF</option><option value="USD">USD</option><option value="EUR">EUR</option></select>
      </div></label>

      <div className="cr-lessons">
        <div className="row"><b>Leçons</b><span className="spacer" /><span className="muted">{lessons.length}</span></div>
        {lessons.map((l, i) => (
          <div className="cr-lesson" key={i}>
            <div className="row" style={{ gap: 6 }}>
              <span className="cr-n">{i + 1}</span>
              <input className="field" style={{ flex: 1 }} value={l.title} onChange={(e) => set(i, "title", e.target.value)} placeholder="Titre de la leçon" aria-label={`Titre de la leçon ${i + 1}`} />
              <button type="button" className="btn" onClick={() => move(i, -1)} aria-label="Monter" disabled={i === 0}>↑</button>
              <button type="button" className="btn" onClick={() => move(i, 1)} aria-label="Descendre" disabled={i === lessons.length - 1}>↓</button>
              <button type="button" className="btn" onClick={() => setLessons(lessons.length > 1 ? lessons.filter((_, j) => j !== i) : [empty()])} aria-label="Supprimer la leçon">✕</button>
            </div>
            <input className="field" value={l.video_url} onChange={(e) => set(i, "video_url", e.target.value)} placeholder="Vidéo principale de la leçon : lien YouTube, Vimeo… (facultatif)" aria-label={`Vidéo de la leçon ${i + 1}`} />
            <textarea className="field" rows={2} value={l.content} onChange={(e) => set(i, "content", e.target.value)} placeholder="Texte, consignes ou exercice (facultatif)" aria-label={`Contenu de la leçon ${i + 1}`} />
            <div className="cr-att"><span className="muted">Joindre à cette leçon : vidéo, audio, ebook, image ou lien</span>
              <AttachmentPicker compact value={l.items} onChange={(v) => setItems(i, v)} />
            </div>
          </div>
        ))}
        <button type="button" className="btn" onClick={() => setLessons([...lessons, empty()])}>+ Ajouter une leçon</button>
      </div>

      <AttachmentPicker value={courseItems} onChange={setCourseItems} title="Ressources pour tout le cours (ebook, support PDF, bonus…)" />
      {step && <p role="status" className="muted">{step}</p>}
      {msg && <p role="status" className="muted">{msg}</p>}
      {created && <a className="btn" href={`/produit/${created}`} style={{ justifySelf: "start" }}>Voir l'aperçu du cours →</a>}
      <div><button className="btn primary" type="submit" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer le cours"}</button></div>
    </form>
  );
}
