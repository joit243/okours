"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabase } from "@/lib/supabase";
import { useRole } from "@/lib/roles";
import { loginThen } from "@/lib/links";

type Course = { id: string; title: string; total: number; done: number; cert: string | null; owner: string | null };

/** Espace apprenant : les cours achetés ou suivis, la progression et les certificats. */
export default function MesCours() {
  const { user, loading } = useRole();
  const router = useRouter();
  const [list, setList] = useState<Course[] | null>(null);

  useEffect(() => { if (!loading && !user) router.replace(loginThen("/mes-cours")); }, [loading, user, router]);
  useEffect(() => {
    const c = getSupabase();
    if (!c || !user) return;
    (async () => {
      const [o, pr, ce] = await Promise.all([
        c.from("orders").select("product_id").eq("buyer_id", user.id).eq("status", "payee"),
        c.from("lesson_progress").select("lesson_id, lessons(product_id)").eq("user_id", user.id),
        c.from("certificates").select("product_id, code").eq("user_id", user.id),
      ]);
      const progress = (pr.data ?? []) as unknown as { lesson_id: string; lessons: { product_id: string } | null }[];
      const ids = new Set<string>([
        ...((o.data ?? []) as { product_id: string }[]).map((r) => r.product_id),
        ...progress.map((r) => r.lessons?.product_id).filter((x): x is string => Boolean(x)),
      ]);
      if (ids.size === 0) return setList([]);
      const { data: prods } = await c.from("products").select("id, title, kind, profiles(full_name), lessons(id)").in("id", Array.from(ids)).eq("kind", "course");
      const certs = new Map(((ce.data ?? []) as { product_id: string; code: string }[]).map((r) => [r.product_id, r.code]));
      setList(((prods ?? []) as unknown as { id: string; title: string; profiles: { full_name: string } | null; lessons: { id: string }[] }[]).map((p) => ({
        id: p.id, title: p.title, owner: p.profiles?.full_name ?? null, total: p.lessons.length,
        done: progress.filter((r) => r.lessons?.product_id === p.id).length, cert: certs.get(p.id) ?? null,
      })));
    })();
  }, [user]);

  if (loading || !user || list === null) return <p className="muted">Chargement de vos cours…</p>;
  const certs = list.filter((c) => c.cert);

  return (
    <>
      <header className="pg-hero"><span className="pg-kicker">Mon parcours</span><h1>Mes cours</h1><p className="pg-lead">Reprenez là où vous vous êtes arrêté, et obtenez vos certificats.</p></header>
      {list.length === 0 ? (
        <div className="empty">Vous ne suivez encore aucun cours. <Link className="ok-link" style={{ margin: 0 }} href="/cours">Découvrir les cours →</Link></div>
      ) : (
        <div className="mc-grid">
          {list.map((c) => {
            const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
            return (
              <article className="mc-card" key={c.id}>
                <div className="mc-cover"><span>{pct === 100 ? "Terminé" : pct > 0 ? "En cours" : "À commencer"}</span></div>
                <div className="mc-body">
                  <h3>{c.title}</h3>
                  {c.owner && <p className="muted" style={{ fontSize: 13.5 }}>par {c.owner}</p>}
                  <div className="lp-bar"><span style={{ width: `${pct}%` }} /></div>
                  <p className="muted" style={{ fontSize: 13 }}>{c.done} / {c.total} leçons · {pct} %</p>
                  <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                    <Link className="btn primary" href={`/apprendre/${c.id}`}>{pct === 0 ? "Commencer" : pct === 100 ? "Revoir" : "Continuer"}</Link>
                    {c.cert && <Link className="btn" href={`/certificat/${c.cert}`}>🎓 Certificat</Link>}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {certs.length > 0 && (
        <section style={{ marginTop: 24 }}>
          <h2 className="mk-h2" style={{ fontSize: 24 }}>Mes certificats</h2>
          <div className="adm-table">
            {certs.map((c) => <div className="adm-row" key={c.id}><span><b>{c.title}</b></span><span className="muted">{c.cert}</span><span /><span><Link className="btn" href={`/certificat/${c.cert}`}>Voir / télécharger</Link></span></div>)}
          </div>
        </section>
      )}
    </>
  );
}
