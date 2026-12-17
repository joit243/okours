import Link from "next/link";
import { plans, SALES_COMMISSION_RATE } from "@/lib/plans";
import { formatMoney } from "@/lib/currency";
import { AdminStats, StaffActivity } from "@/components/AdminTools";

const icon = {
  courses: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h11a3 3 0 0 1 3 3v11H7a3 3 0 0 1-3-3V5z" /><path d="M8 9l4 2.5L8 14z" /></svg>,
  shop: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 8h14l-1 11H6L5 8z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>,
  network: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="6" cy="7" r="2.5" /><circle cx="18" cy="7" r="2.5" /><circle cx="12" cy="17" r="2.5" /><path d="M8 8.5l3 6.5M16 8.5l-3 6.5" /></svg>,
  community: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 6h16v10H9l-5 4V6z" /></svg>,
};

const features = [
  { key: "courses" as const, title: "Des cours qui se suivent", text: "Leçons, progression et accès sécurisé. Vos élèves reprennent là où ils se sont arrêtés." },
  { key: "shop" as const, title: "Une boutique qui vend", text: "Produits numériques, ebooks et services. Paiements par Mobile Money grâce à Chariow." },
  { key: "network" as const, title: "Un réseau utile", text: "Trouvez des créateurs, formateurs et entrepreneurs par compétence et par pays." },
  { key: "community" as const, title: "Des communautés vivantes", text: "Créez votre serveur, vos salons et vos annonces, dans l'esprit de Discord." },
];

export default function Accueil() {
  const paid = plans.filter((p) => p.monthlyPriceUsd > 0);
  return (
    <>
      <section className="mk-hero">
        <span className="mk-eyebrow mk-rise"><b>●</b> Apprends. Applique. Gagne.</span>
        <h1 className="mk-title mk-rise d1">Votre académie, votre boutique et votre communauté, au même endroit.</h1>
        <p className="mk-lead mk-rise d2">Okours réunit ce que les créateurs utilisent sur plusieurs outils : cours en ligne, vente de produits, réseau et serveurs de communauté. Pour tous les pays.</p>
        <div className="mk-cta mk-rise d3">
          <Link href="/connexion" className="mk-btn light">Créer mon espace →</Link>
          <Link href="/cours" className="mk-btn ghost">Explorer les cours</Link>
        </div>
        <div className="mk-proof mk-rise d3">
          <div><strong>4</strong><span>espaces en un</span></div>
          <div><strong>{SALES_COMMISSION_RATE * 100} %</strong><span>de commission, pas plus</span></div>
          <div><strong>Mobile Money</strong><span>via Chariow</span></div>
        </div>
      </section>

      <AdminStats />
      <StaffActivity />

      <section className="mk-section">
        <p className="mk-kicker">Fonctionnalités</p>
        <h2 className="mk-h2">Tout ce qu'il faut pour vivre de ce que vous savez.</h2>
        <p className="mk-sub">Plus besoin de jongler entre cinq outils. Une seule plateforme, un seul compte, un seul tableau de bord.</p>
        <div className="mk-features">
          {features.map((f) => (
            <article className="mk-feature" key={f.title}>
              <div className="mk-icon" aria-hidden="true">{icon[f.key]}</div>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mk-section">
        <p className="mk-kicker">Pour qui</p>
        <h2 className="mk-h2">Créateurs, formateurs et entrepreneurs.</h2>
        <div className="mk-audience">
          <article className="mk-card">
            <span className="mk-tag">Visiteurs</span>
            <h3>Apprendre et acheter</h3>
            <p className="muted">Trouvez des formations et des produits, et suivez vos achats au même endroit.</p>
            <ul><li>Cours et produits des créateurs</li><li>Accès au réseau</li><li>Rejoindre les communautés</li></ul>
          </article>
          <article className="mk-card">
            <span className="mk-tag">Créateurs</span>
            <h3>Vendre sans friction</h3>
            <p className="muted">Publiez vos produits, encaissez et suivez vos ventes depuis votre espace créateur.</p>
            <ul><li>Produits et services</li><li>Encaissement Mobile Money</li><li>Commission de 2 % seulement</li></ul>
          </article>
          <article className="mk-card">
            <span className="mk-tag">Formateurs</span>
            <h3>Former à votre rythme</h3>
            <p className="muted">Candidatez pour devenir formateur à l'académie Okours et publiez vos cours.</p>
            <ul><li>Cours et leçons</li><li>Suivi des élèves</li><li>Candidature en ligne</li></ul>
          </article>
        </div>
      </section>

      <section className="mk-section">
        <p className="mk-kicker">Tarifs</p>
        <h2 className="mk-h2">Un abonnement mensuel, simple.</h2>
        <p className="mk-sub">Commencez gratuitement en tant que visiteur. Passez à un abonnement quand vous êtes prêt à vendre.</p>
        <div className="mk-plans">
          {paid.map((p, i) => (
            <article className={`mk-plan${i === 2 ? " hot" : ""}`} key={p.id}>
              <h3>{p.name}</h3>
              <p className="mk-price">{formatMoney(p.monthlyPriceUsd, "USD")}<small> / mois</small></p>
              <p style={{ opacity: .8, fontSize: 14.5 }}>{p.summary}</p>
              <ul>{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
            </article>
          ))}
        </div>
      </section>

      <section className="mk-section">
        <p className="mk-kicker">Comment ça marche</p>
        <h2 className="mk-h2">Créez, vendez, grandissez.</h2>
        <div className="mk-steps">
          <div className="mk-step"><span>01</span><h3>Créez votre espace</h3><p>Ajoutez vos cours, vos produits et vos informations de paiement.</p></div>
          <div className="mk-step"><span>02</span><h3>Vendez partout</h3><p>Vos clients achètent en quelques clics, avec Mobile Money.</p></div>
          <div className="mk-step"><span>03</span><h3>Réunissez votre communauté</h3><p>Créez un serveur, des salons et des annonces pour vos clients.</p></div>
        </div>
      </section>

      <section className="mk-ticker" aria-label="Types de produits">
        <div className="mk-ticker-track">
          {["Cours en ligne", "Ebooks", "Templates", "Coaching", "Logiciels", "Communautés", "Licences", "Bundles"].concat(["Cours en ligne", "Ebooks", "Templates", "Coaching", "Logiciels", "Communautés", "Licences", "Bundles"]).map((t, i) => (
            <span key={i}>{t}</span>
          ))}
        </div>
      </section>

      <section className="mk-final">
        <div>
          <h2>Prêt à transformer votre savoir en revenu ?</h2>
          <p className="muted" style={{ marginTop: 10 }}>Créez votre espace en quelques minutes. Commencez gratuitement.</p>
        </div>
        <Link href="/connexion" className="mk-btn primary">Créer mon espace →</Link>
      </section>

      <footer className="mk-footer">
        <div className="mk-footer-top">
          <div><strong>Okours academy</strong><p className="muted">Apprends. Applique. Gagne.</p></div>
          <nav aria-label="Pied de page">
            <Link href="/cours">Cours</Link>
            <Link href="/boutique">Boutique</Link>
            <Link href="/reseau">Réseau</Link>
            <Link href="/communautes">Communautés</Link>
            <Link href="/tarifs">Tarifs</Link>
            <Link href="/devenir-formateur">Devenir formateur</Link>
          </nav>
        </div>
        <p className="muted" style={{ fontSize: 13 }}>© {new Date().getFullYear()} Okours academy. Tous droits réservés.</p>
      </footer>
    </>
  );
}
