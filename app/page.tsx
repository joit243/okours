import { courses, communities, formatPrice } from "@/lib/data";

export default function Accueil() {
  const enrolled = courses.slice(0, 2);
  return (
    <>
      <section className="hero">
        <p className="slogan">Apprends. Applique. Gagne.</p>
        <h1>Vos cours, votre boutique, votre réseau et votre communauté au même endroit.</h1>
        <p>Okours academy réunit ce que les créateurs utilisent ailleurs, pour tous les pays.</p>
      </section>

      <div className="section-head"><div><h2>Reprendre où vous en étiez</h2><p>Vos cours en cours de suivi.</p></div></div>
      <div className="grid">
        {enrolled.map((c) => (
          <article className="card" key={c.id}>
            <div className="thumb"><span>{c.lessons} leçons · {c.level}</span></div>
            <div><h3>{c.title}</h3><p className="muted" style={{ fontSize: 13 }}>{c.author} · {c.category}</p></div>
            <div className="bar"><i style={{ width: "40%" }} /></div>
          </article>
        ))}
      </div>

      <div className="section-head"><div><h2>Communautés</h2><p>Des espaces de discussion par thème.</p></div></div>
      <div className="grid">
        {communities.map((k) => (
          <article className="card" key={k.id}>
            <h3>{k.name}</h3>
            <p className="muted">{k.description}</p>
            <p className="muted" style={{ fontSize: 13 }}>{k.members.toLocaleString("fr-FR")} membres · {formatPrice(0)}</p>
          </article>
        ))}
      </div>
    </>
  );
}
