import { ActionButton } from "@/components/ActionButton";
import { listCourses } from "@/lib/repo";
import { formatPrice } from "@/lib/data";

export default async function Cours() {
  const courses = await listCourses();
  return (
    <>
      <header className="pg-hero"><span className="pg-kicker">Okours academy</span><h1>Cours</h1><p className="pg-lead">Formations en ligne, du premier pas à la maîtrise.</p></header>
      <div className="grid">
        {courses.map((c) => (
          <article className="card" key={c.id}>
            <div className="thumb"><span>{c.lessons ? `${c.lessons} leçons · ` : ""}{c.level}</span></div>
            <div><h3>{c.title}</h3><p className="muted" style={{ fontSize: 13 }}>{c.author} · {c.category}</p></div>
            <div className="row" style={{ marginTop: "auto" }}>
              <span className="price">{formatPrice(c.price)}</span>
              <span className="spacer" />
              <ActionButton idle={c.price === 0 ? "S’inscrire" : "Acheter"} done="Inscrit ✓" />
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
