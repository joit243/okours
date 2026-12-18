"use client";

import { useMemo, useState } from "react";
import type { Course } from "@/lib/data";
import { CourseCard } from "./CourseCard";

/** Catalogue : recherche, thèmes, niveaux et filtre gratuit. */
export function CourseExplorer({ courses }: { courses: Course[] }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("Tous");
  const [level, setLevel] = useState("Tous niveaux");
  const [freeOnly, setFreeOnly] = useState(false);
  const cats = ["Tous", ...Array.from(new Set(courses.map((c) => c.category)))];
  const levels = ["Tous niveaux", ...Array.from(new Set(courses.map((c) => c.level).filter((l) => l !== "Tous niveaux")))];

  const list = useMemo(() => courses.filter((c) =>
    (cat === "Tous" || c.category === cat) &&
    (level === "Tous niveaux" || c.level === level || c.level === "Tous niveaux") &&
    (!freeOnly || c.price === 0) &&
    (q.trim() === "" || `${c.title} ${c.author} ${c.category}`.toLowerCase().includes(q.trim().toLowerCase()))
  ), [courses, q, cat, level, freeOnly]);

  return (
    <div className="ck-explorer">
      <div className="ck-filters">
        <input className="field ck-search" type="search" placeholder="Rechercher un cours, un formateur…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un cours" />
        <select className="field" value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Niveau">
          {levels.map((l) => <option key={l}>{l}</option>)}
        </select>
        <label className="ck-check"><input type="checkbox" checked={freeOnly} onChange={(e) => setFreeOnly(e.target.checked)} /> Gratuits</label>
      </div>
      <div className="ck-chips" role="tablist" aria-label="Thèmes">
        {cats.map((c) => (
          <button key={c} role="tab" aria-selected={cat === c} className={cat === c ? "ck-chip on" : "ck-chip"} onClick={() => setCat(c)}>{c}</button>
        ))}
      </div>
      <p className="muted ck-count">{list.length} cours</p>
      {list.length === 0 ? <div className="empty">{courses.length === 0 ? "Aucun cours publié pour le moment. Revenez bientôt !" : "Aucun cours ne correspond à votre recherche."}</div> : (
        <div className="ck-grid">{list.map((c) => <CourseCard c={c} key={c.id} />)}</div>
      )}
    </div>
  );
}
