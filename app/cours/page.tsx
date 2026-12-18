import Link from "next/link";
import { listCourses } from "@/lib/repo";
import { tracks } from "@/lib/tracks";
import { CourseExplorer } from "@/components/marketing/CourseExplorer";
import { Footer } from "@/components/marketing/Footer";
import { AdminProducts } from "@/components/AdminTools";

// Toujours lire la base : un produit publié doit apparaître tout de suite.
export const dynamic = "force-dynamic";

export default async function Cours() {
  const courses = await listCourses();
  return (
    <>
      {/* Héros de la page Cours */}
      <section className="ok-hero ok-hero-sm">
        <div className="ok-hero-text">
          <span className="mk-eyebrow"><b>●</b> Cours</span>
          <h1 className="ok-hero-title">Des formations qui mènent <em>à un résultat.</em></h1>
          <p className="mk-lead">Leçons courtes, exercices pratiques et formateurs validés par Okours. Et après la formation, tout est prêt pour vendre ce que vous avez appris.</p>
          <div className="mk-cta">
            <a href="#catalogue" className="mk-btn light">Voir le catalogue ↓</a>
            <a href="#parcours" className="mk-btn ghost">Les parcours</a>
          </div>
        </div>
        <div className="ok-hero-mini" aria-hidden="true">
          <div><strong>{courses.length}</strong><span>cours disponibles</span></div>
          <div><strong>{tracks.length}</strong><span>parcours</span></div>
          <div><strong>{courses.filter((c) => c.price === 0).length}</strong><span>cours gratuits</span></div>
        </div>
      </section>

      <div style={{ marginTop: 28 }}><AdminProducts scope="cours" /></div>

      {/* Catalogue */}
      <section className="mk-section" id="catalogue">
        <p className="mk-kicker">Catalogue</p>
        <h2 className="mk-h2">Trouvez votre prochain cours.</h2>
        <CourseExplorer courses={courses} />
      </section>

      {/* Parcours détaillés */}
      <section className="mk-section" id="parcours">
        <p className="mk-kicker">Parcours</p>
        <h2 className="mk-h2">Choisissez une direction.</h2>
        <div className="ok-track-list">
          {tracks.map((t, i) => {
            const n = courses.filter((c) => c.category === t.category).length;
            return (
              <article className="ok-track-row" id={t.id} key={t.id}>
                <span className="ok-track-n">0{i + 1}</span>
                <div>
                  <h3>{t.title}</h3>
                  <p className="muted">{t.summary}</p>
                </div>
                <ul>{t.topics.map((x) => <li key={x}>{x}</li>)}</ul>
                <span className="ok-track-count">{n} cours</span>
              </article>
            );
          })}
        </div>
      </section>

      {/* Déroulement */}
      <section className="mk-section">
        <p className="mk-kicker">Déroulement</p>
        <h2 className="mk-h2">Comment se passe une formation.</h2>
        <div className="ok-steps">
          <div className="ok-step"><span>01</span><h3>Inscrivez-vous</h3><p>Choisissez un cours gratuit ou payez par Mobile Money. L'accès est immédiat.</p></div>
          <div className="ok-step"><span>02</span><h3>Pratiquez</h3><p>Suivez les leçons à votre rythme, faites les exercices, posez vos questions dans la communauté.</p></div>
          <div className="ok-step"><span>03</span><h3>Passez à l'action</h3><p>Lancez votre projet : boutique, offre de service ou première formation à vendre.</p></div>
        </div>
      </section>

      {/* Avantages */}
      <section className="mk-section">
        <p className="mk-kicker">Avantages</p>
        <h2 className="mk-h2">Ce que vous gagnez avec Okours.</h2>
        <div className="ok-benefits">
          <div><h3>Accès durable</h3><p>Revenez sur vos leçons quand vous voulez.</p></div>
          <div><h3>Formateurs validés</h3><p>Chaque formateur est examiné par l'équipe.</p></div>
          <div><h3>Communauté</h3><p>Des serveurs par thème pour avancer ensemble.</p></div>
          <div><h3>Exercices pratiques</h3><p>Chaque leçon se termine par une mise en pratique.</p></div>
          <div><h3>Paiement local</h3><p>Mobile Money et devise de votre pays.</p></div>
        </div>
      </section>

      <section className="ok-final">
        <h2>Vous avez un savoir à transmettre ?</h2>
        <p>Rejoignez les formateurs de l'académie Okours et publiez vos cours.</p>
        <div className="mk-cta" style={{ justifyContent: "center" }}>
          <Link href="/devenir-formateur" className="mk-btn light">Devenir formateur</Link>
          <Link href="/tarifs" className="mk-btn ghost">Voir les abonnements</Link>
        </div>
      </section>

      <Footer />
    </>
  );
}
