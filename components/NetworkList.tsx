"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";

type M = { id: string; full_name: string; role: string; city: string | null; bio: string | null; avatar_url: string | null; is_trainer: boolean | null };
type S = { owner_id: string; slug: string; name: string };
const ROLE: Record<string, string> = { createur: "Créateur", createur_pro: "Créateur Pro", membre: "Membre" };

/** Réseau : les vrais créateurs inscrits sur Okours, avec leur boutique. */
export function NetworkList() {
  const [list, setList] = useState<M[] | null>(null);
  const [stores, setStores] = useState<Record<string, S>>({});
  const [q, setQ] = useState("");

  useEffect(() => {
    const c = getSupabase();
    if (!c) return setList([]);
    c.from("profiles").select("id, full_name, role, city, bio, avatar_url, is_trainer").neq("role", "visiteur").order("full_name")
      .then(({ data }) => setList((data ?? []) as M[]));
    c.from("stores").select("owner_id, slug, name").then(({ data }) => {
      const m: Record<string, S> = {};
      for (const s of (data ?? []) as S[]) m[s.owner_id] = s;
      setStores(m);
    });
  }, []);

  if (!list) return <p className="muted">Chargement du réseau…</p>;
  const shown = list.filter((m) => `${m.full_name} ${m.city ?? ""} ${m.bio ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <input className="field ck-search" type="search" placeholder="Rechercher un créateur, une ville…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher" style={{ marginBottom: 14 }} />
      {shown.length === 0 ? <div className="empty">{list.length === 0 ? "Aucun créateur dans le réseau pour le moment." : "Aucun résultat."}</div> : (
        <div className="grid">
          {shown.map((m) => (
            <article className="card" key={m.id}>
              <div className="row">
                {m.avatar_url ? <img src={m.avatar_url} alt="" className="avatar" style={{ objectFit: "cover" }} /> : <div className="avatar">{(m.full_name || "?").split(" ").map((w) => w[0]).join("").slice(0, 2)}</div>}
                <div><h3>{m.full_name || "Créateur Okours"}</h3><p className="muted" style={{ fontSize: 13 }}>{ROLE[m.role] ?? m.role}{m.city ? ` · ${m.city}` : ""}</p></div>
              </div>
              {m.is_trainer && <div className="tags"><span className="tag">Formateur Okours</span></div>}
              {m.bio && <p className="muted" style={{ fontSize: 14 }}>{m.bio}</p>}
              {stores[m.id] ? <Link className="btn" href={`/boutique/${stores[m.id].slug}`}>Voir sa boutique</Link> : <span className="muted" style={{ fontSize: 13 }}>Pas encore de boutique</span>}
            </article>
          ))}
        </div>
      )}
    </>
  );
}
