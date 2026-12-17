"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { getSupabase } from "@/lib/supabase";
import { useRole } from "@/lib/roles";
import { loginThen } from "@/lib/links";
import { embedUrl } from "@/lib/video";
import { ProductFileList } from "@/components/ProductFiles";
import { FILE_FIELDS, type ProductFile } from "@/lib/files";

type Lesson = { id: string; position: number; title: string; content: string | null; video_url: string | null };

/** Lecteur de cours : parcours leçon par leçon, progression, ressources, certificat à la fin. */
function Apprendre() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const { user, loading } = useRole();
  const [title, setTitle] = useState("");
  const [lessons, setLessons] = useState<Lesson[] | null>(null);
  const [files, setFiles] = useState<ProductFile[]>([]);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [cert, setCert] = useState<string | null>(null);
  const [access, setAccess] = useState<boolean | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (!loading && !user) router.replace(loginThen(`/apprendre/${id}`)); }, [loading, user, router, id]);

  const load = useCallback(async () => {
    const c = getSupabase();
    if (!c || !user) return;
    const a = await c.rpc("has_product_access", { p: id });
    setAccess(Boolean(a.data));
    if (!a.data) return;
    const [p, l, f, pr, ce] = await Promise.all([
      c.from("products").select("title").eq("id", id).maybeSingle(),
      c.from("lessons").select("id, position, title, content, video_url").eq("product_id", id).order("position"),
      c.from("product_files").select(FILE_FIELDS).eq("product_id", id).order("position"),
      c.from("lesson_progress").select("lesson_id").eq("user_id", user.id),
      c.from("certificates").select("code").eq("user_id", user.id).eq("product_id", id).maybeSingle(),
    ]);
    setTitle((p.data as { title: string } | null)?.title ?? "Cours");
    setLessons((l.data ?? []) as Lesson[]);
    setFiles((f.data ?? []) as ProductFile[]);
    setDone(new Set(((pr.data ?? []) as { lesson_id: string }[]).map((r) => r.lesson_id)));
    setCert((ce.data as { code: string } | null)?.code ?? null);
  }, [id, user]);
  useEffect(() => { load(); }, [load]);

  const currentId = useMemo(() => {
    if (!lessons?.length) return null;
    const asked = params.get("lecon");
    if (asked && lessons.some((l) => l.id === asked)) return asked;
    return (lessons.find((l) => !done.has(l.id)) ?? lessons[0]).id;
  }, [lessons, params, done]);

  if (loading || !user || access === null) return <p className="muted">Chargement du cours…</p>;
  if (!access) {
    return (
      <section className="pay-status">
        <span className="pg-kicker">Cours</span><h1>Ce cours n'est pas encore dans votre parcours</h1>
        <p>Inscrivez-vous ou achetez le cours pour accéder aux leçons.</p>
        <Link className="btn primary" href={`/produit/${id}`}>Voir le cours</Link>
      </section>
    );
  }
  if (!lessons) return <p className="muted">Chargement du cours…</p>;
  if (lessons.length === 0) return <section className="pay-status"><h1>{title}</h1><p>Les leçons de ce cours arrivent bientôt.</p></section>;

  const all = lessons;
  const idx = lessons.findIndex((l) => l.id === currentId);
  const cur = lessons[idx];
  const doneCount = lessons.filter((l) => done.has(l.id)).length;
  const pct = Math.round((doneCount / lessons.length) * 100);
  const finished = lessons.every((l) => done.has(l.id));
  const go = (lid: string) => router.replace(`/apprendre/${id}?lecon=${lid}`, { scroll: false });
  const embed = embedUrl(cur.video_url);

  async function toggleDone() {
    const c = getSupabase()!;
    setBusy(true); setMsg(null);
    const r = done.has(cur.id)
      ? await c.from("lesson_progress").delete().eq("user_id", user!.id).eq("lesson_id", cur.id)
      : await c.from("lesson_progress").insert({ user_id: user!.id, lesson_id: cur.id });
    setBusy(false);
    if (r.error) return setMsg(r.error.message);
    const next = new Set(done);
    if (done.has(cur.id)) next.delete(cur.id); else next.add(cur.id);
    setDone(next);
    if (!done.has(cur.id) && idx < all.length - 1) go(all[idx + 1].id);
  }

  async function certificate() {
    setBusy(true); setMsg(null);
    const { data, error } = await getSupabase()!.rpc("issue_certificate", { p: id });
    setBusy(false);
    if (error) return setMsg(error.message);
    setCert(String(data));
    router.push(`/certificat/${data}`);
  }

  return (
    <div className="lp-page">
      <header className="lp-head">
        <Link href={`/produit/${id}`} className="muted">← Aperçu du cours</Link>
        <h1>{title}</h1>
        <div className="lp-progress">
          <div className="lp-bar"><span style={{ width: `${pct}%` }} /></div>
          <b>{pct} %</b><span className="muted">{lessons.filter((l) => done.has(l.id)).length} / {lessons.length} leçons terminées</span>
        </div>
      </header>

      <div className="lp-layout">
        <aside className="lp-side" aria-label="Leçons">
          <ol>
            {lessons.map((l, i) => (
              <li key={l.id}>
                <button className={l.id === cur.id ? "lp-item on" : "lp-item"} onClick={() => go(l.id)}>
                  <span className={done.has(l.id) ? "lp-check ok" : "lp-check"} aria-hidden="true">{done.has(l.id) ? "✓" : i + 1}</span>
                  <span>{l.title}</span>
                </button>
              </li>
            ))}
          </ol>
          <div className={finished ? "lp-cert ready" : "lp-cert"}>
            <b>🎓 Certificat</b>
            {cert ? <Link className="btn primary" href={`/certificat/${cert}`}>Voir mon certificat</Link>
              : finished ? <button className="btn primary" onClick={certificate} disabled={busy}>Générer mon certificat</button>
              : <span className="muted">Terminez toutes les leçons pour le débloquer.</span>}
          </div>
        </aside>

        <article className="lp-main">
          <span className="pg-kicker">Leçon {idx + 1} sur {lessons.length}</span>
          <h2>{cur.title}</h2>
          {embed ? <div className="lp-video"><iframe src={embed} title={cur.title} allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen /></div>
            : cur.video_url ? <a className="btn" href={cur.video_url} target="_blank" rel="noopener noreferrer">▶ Regarder la vidéo de la leçon</a> : null}
          {cur.content && <div className="lp-content">{cur.content}</div>}
          {files.filter((f) => f.lesson_id === cur.id).length > 0 && (
            <section><h3>Ressources de la leçon</h3><ProductFileList files={files.filter((f) => f.lesson_id === cur.id)} access /></section>
          )}
          {idx === 0 && files.filter((f) => !f.lesson_id).length > 0 && (
            <section><h3>Ressources du cours</h3><ProductFileList files={files.filter((f) => !f.lesson_id)} access /></section>
          )}
          {msg && <p className="pay-err">{msg}</p>}
          <div className="lp-nav">
            <button className="btn" disabled={idx === 0} onClick={() => go(lessons[idx - 1].id)}>← Précédente</button>
            <button className={done.has(cur.id) ? "btn on" : "btn primary"} onClick={toggleDone} disabled={busy}>
              {done.has(cur.id) ? "✓ Terminée (annuler)" : idx < lessons.length - 1 ? "Terminer et continuer →" : "Terminer la leçon"}
            </button>
            {idx < lessons.length - 1 && <button className="btn" onClick={() => go(lessons[idx + 1].id)}>Suivante →</button>}
          </div>
          {finished && !cert && <p className="sub-ok">Bravo, vous avez terminé le cours ! <button className="btn primary" style={{ marginLeft: 8 }} onClick={certificate} disabled={busy}>Générer mon certificat</button></p>}
        </article>
      </div>
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<p className="muted">Chargement…</p>}><Apprendre /></Suspense>;
}
