import Link from "next/link";
import { plans, SALES_COMMISSION_RATE } from "@/lib/plans";
import { formatMoney } from "@/lib/currency";
import { listCourses } from "@/lib/repo";
import { tracks } from "@/lib/tracks";
import { AdminStats, StaffActivity } from "@/components/AdminTools";
import { CourseCard } from "@/components/marketing/CourseCard";
import { Carousel } from "@/components/marketing/CourseCarousel";
import { Footer } from "@/components/marketing/Footer";

// Toujours lire la base : un produit publié doit apparaître tout de suite.
export const dynamic = "force-dynamic";

export default async function Accueil() {
  const courses = await listCourses();
  const paid = plans.filter((p) => p.monthlyPriceUsd > 0);
  return (
    <>
      {/* 1. Héros : texte à gauche, visuel de la plateforme à droite */}
      <section className="ok-hero">
        <div className="ok-hero-text">
          <span className="mk-eyebrow mk-rise"><b>●</b> L'académie des créateurs et entrepreneurs</span>
          <h1 className="ok-hero-title mk-rise d1">Apprenez un métier. <em>Vendez votre savoir.</em></h1>
          <p className="mk-lead mk-rise d2">Okours réunit des formations concrètes, une boutique, un réseau et des communautés. Tout ce qu'il faut pour passer de l'apprentissage aux premiers revenus.</p>
          <div className="mk-cta mk-rise d3">
            <Link href="/cours" className="mk-btn light">Explorer les cours →</Link>
            <Link href="/tarifs" className="mk-btn ghost">Devenir créateur</Link>
            <Link href="/devenir-formateur" className="mk-btn ghost">Enseigner sur Okours</Link>
          </div>
        </div>

        <div className="ok-hero-visual mk-rise d2" aria-hidden="true">
          <div className="ok-screen">
            <div className="ok-screen-bar"><i /><i /><i /></div>
            <div className="ok-screen-video"><span className="ok-play">▶</span><div className="ok-screen-caption"><b>Leçon 4</b> · Fixer le bon prix</div></div>
            <div className="ok-progress"><span style={{ width: "62%" }} /></div>
            <div className="ok-screen-rows"><span /><span /><span /></div>
          </div>
          <div className="ok-float f1"><span className="ok-dot ok-green" /> Nouvelle vente <b>+15 000 FCFA</b></div>
          <div className="ok-float f2"><span className="ok-avatars"><i>AD</i><i>KM</i><i>FN</i></span> 128 membres en ligne</div>
          <div className="ok-float f3"><span className="ok-dot" /> Leçon terminée ✓</div>
        </div>
      </section>

      <AdminStats />
      <StaffActivity />

      {/* 2. Mission : texte + deux visuels */}
      <section className="ok-split mk-section">
        <div>
          <p className="mk-kicker">Notre mission</p>
          <h2 className="mk-h2">Rendre le savoir utile, et rentable.</h2>
          <p className="mk-sub">Beaucoup de talents apprennent seuls, sans réseau ni moyen simple d'être payés. Okours rassemble au même endroit la formation, la vente et la communauté, avec des paiements adaptés à chaque pays.</p>
          <Link href="/cours" className="ok-link">Découvrir l'académie →</Link>
        </div>
        <div className="ok-tiles" aria-hidden="true">
          <div className="ok-tile ok-tile-a"><span>Apprendre</span><strong>Cours en ligne</strong></div>
          <div className="ok-tile ok-tile-b"><span>Transmettre</span><strong>Formateurs validés</strong></div>
        </div>
      </section>

      {/* 3. Chiffres clés */}
      <section className="ok-stats">
        <div><strong>4</strong><span>espaces en un : cours, boutique, réseau, communautés</span></div>
        <div><strong>{SALES_COMMISSION_RATE * 100} %</strong><span>de commission sur les ventes, rien de plus</span></div>
        <div><strong>Tous pays</strong><span>prix affichés dans votre devise, paiement Mobile Money</span></div>
      </section>

      {/* 4. Comment ça marche : le slogan en trois étapes */}
      <section className="mk-section">
        <p className="mk-kicker">Comment ça marche</p>
        <h2 className="mk-h2">Apprends. Applique. Gagne.</h2>
        <div className="ok-steps">
          <div className="ok-step"><span>01</span><h3>Apprends</h3><p>Choisissez un parcours et suivez des leçons courtes, à votre rythme, depuis votre téléphone.</p></div>
          <div className="ok-step"><span>02</span><h3>Applique</h3><p>Mettez en pratique avec des exercices et l'aide de la communauté et des formateurs.</p></div>
          <div className="ok-step"><span>03</span><h3>Gagne</h3><p>Ouvrez votre espace créateur, vendez vos produits et encaissez par Mobile Money.</p></div>
        </div>
      </section>

      {/* 5. Parcours */}
      <section className="mk-section">
        <div className="ok-head-row">
          <div>
            <p className="mk-kicker">Nos parcours</p>
            <h2 className="mk-h2">Quatre parcours pour démarrer.</h2>
          </div>
          <Link href="/cours" className="ok-link">Tous les cours →</Link>
        </div>
        <div className="ok-tracks">
          {tracks.map((t, i) => (
            <Link href={`/cours#${t.id}`} className="ok-track" key={t.id}>
              <span className="ok-track-n">0{i + 1}</span>
              <h3>{t.title}</h3>
              <p>{t.summary}</p>
              <span className="ok-track-go">Voir le parcours →</span>
            </Link>
          ))}
        </div>
      </section>

      {/* 6. Cours à la une + impact */}
      <section className="mk-section">
        <p className="mk-kicker">À la une</p>
        <h2 className="mk-h2">Les cours du moment.</h2>
        {courses.length > 0 ? (
          <Carousel label="Cours à la une">
            {courses.map((c) => <CourseCard c={c} key={c.id} />)}
          </Carousel>
        ) : (
          <div className="empty">Les premiers cours arrivent bientôt. <Link className="ok-link" style={{ margin: 0 }} href="/devenir-formateur">Devenez formateur Okours →</Link></div>
        )}
        <div className="ok-impact">
          <div><h3>Autonomie</h3><p>Des compétences concrètes, utilisables dès la première semaine.</p></div>
          <div><h3>Revenus</h3><p>Une boutique prête à vendre et des paiements locaux, sans démarches compliquées.</p></div>
          <div><h3>Communauté</h3><p>Des serveurs par thème pour échanger, s'entraider et trouver des partenaires.</p></div>
        </div>
      </section>

      {/* 7. Nos engagements */}
      <section className="mk-section ok-values">
        <div>
          <p className="mk-kicker">Nos engagements</p>
          <h2 className="mk-h2">Une plateforme pensée pour ceux qui construisent.</h2>
        </div>
        <div className="ok-values-grid">
          <div><h3>La pratique d'abord</h3><p>Chaque cours mène à un résultat concret : une offre, une page, une première vente.</p></div>
          <div><h3>Des prix justes</h3><p>Un abonnement clair et {SALES_COMMISSION_RATE * 100} % de commission. Vous gardez l'essentiel de vos revenus.</p></div>
          <div><h3>Des paiements locaux</h3><p>Mobile Money et devise de votre pays, grâce à Chariow.</p></div>
          <div><h3>Des formateurs choisis</h3><p>Chaque formateur est validé par l'équipe Okours avant de publier.</p></div>
        </div>
      </section>

      {/* 8. Abonnements */}
      <section className="mk-section">
        <p className="mk-kicker">Abonnements</p>
        <h2 className="mk-h2">Apprenez gratuitement, vendez quand vous êtes prêt.</h2>
        <div className="mk-plans">
          {paid.map((p, i) => (
            <article className={`mk-plan${i === 2 ? " hot" : ""}`} key={p.id}>
              <h3>{p.name}</h3>
              <p className="mk-price">{formatMoney(p.monthlyPriceUsd, "USD")}<small> / mois</small></p>
              <p style={{ opacity: .8, fontSize: 14.5 }}>{p.summary}</p>
              <ul>{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
              <Link href={`/abonnement?plan=${p.id}`} className={i === 2 ? "mk-btn light" : "mk-btn primary"} style={{ marginTop: "auto", justifyContent: "center" }}>Choisir {p.name}</Link>
            </article>
          ))}
        </div>
      </section>

      {/* 9. Appel à l'action */}
      <section className="ok-final">
        <h2>Construisez la suite dès aujourd'hui.</h2>
        <p>Rejoignez Okours en tant qu'apprenant, créateur ou formateur.</p>
        <div className="mk-cta" style={{ justifyContent: "center" }}>
          <Link href="/cours" className="mk-btn light">Commencer à apprendre</Link>
          <Link href="/espace-createur/nouveau?type=produit" className="mk-btn ghost">Vendre mes produits</Link>
          <Link href="/devenir-formateur" className="mk-btn ghost">Devenir formateur</Link>
        </div>
      </section>

      <Footer />
    </>
  );
}
