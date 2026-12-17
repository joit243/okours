"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { initials, STORE_FIELDS, type Store } from "@/lib/stores";

type Row = Store & { profiles: { full_name: string } | null };

/** Les boutiques ouvertes des créateurs, chacune menant à sa vitrine. */
export function StoreDirectory() {
  const [stores, setStores] = useState<Row[] | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [q, setQ] = useState("");

  useEffect(() => {
    const c = getSupabase();
    if (!c) return setStores([]);
    c.from("stores").select(`${STORE_FIELDS}, profiles(full_name)`).eq("status", "ouverte").order("created_at", { ascending: false })
      .then(({ data }) => setStores((data ?? []) as unknown as Row[]));
    c.from("products").select("owner_id").eq("published", true).then(({ data }) => {
      const m: Record<string, number> = {};
      for (const r of (data ?? []) as { owner_id: string }[]) m[r.owner_id] = (m[r.owner_id] ?? 0) + 1;
      setCounts(m);
    });
  }, []);

  if (stores === null) return <p className="muted">Chargement des boutiques…</p>;
  const list = stores.filter((s) => q.trim() === "" || `${s.name} ${s.tagline ?? ""} ${s.profiles?.full_name ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <>
      {stores.length > 3 && <input className="field ck-search" style={{ marginBottom: 14 }} type="search" placeholder="Rechercher une boutique ou un créateur…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher une boutique" />}
      {list.length === 0 ? (
        <div className="empty">
          {stores.length === 0 ? <>Aucune boutique ouverte pour le moment. <Link className="ok-link" style={{ margin: 0 }} href="/espace-createur#boutique">Ouvrez la première →</Link></> : "Aucune boutique ne correspond."}
        </div>
      ) : (
        <div className="st-dir">
          {list.map((s) => (
            <Link key={s.id} href={`/boutique/${s.slug}`} className="st-dir-card" style={{ ["--st" as string]: s.accent || "#1f6bff" }}>
              <div className="st-dir-cover" aria-hidden="true" />
              {s.logo_url ? <img src={s.logo_url} alt="" className="st-logo" /> : <span className="st-logo st-logo-txt" aria-hidden="true">{initials(s.name)}</span>}
              <b>{s.name}</b>
              <span className="muted st-dir-tag">{s.tagline || `par ${s.profiles?.full_name ?? "un créateur"}`}</span>
              <span className="st-dir-meta">{counts[s.owner_id] ?? 0} produit{(counts[s.owner_id] ?? 0) > 1 ? "s" : ""} · Visiter →</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
