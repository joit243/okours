import Link from "next/link";
import { CommunityHub } from "@/components/CommunityHub";
import { listCommunities } from "@/lib/repo";
import { AdminCommunities } from "@/components/AdminTools";
import { SubscribersOnly } from "@/components/RoleGates";
import { Footer } from "@/components/marketing/Footer";

// Toujours lire la base : un produit publié doit apparaître tout de suite.
export const dynamic = "force-dynamic";

const benefits = [
  { t: "Entraide entre membres", d: "Posez vos questions, les autres membres vous répondent." },
  { t: "Lives réguliers", d: "Sessions en direct avec les formateurs et les animateurs." },
  { t: "Retours sur vos projets", d: "Partagez une page, une vidéo, une offre : on vous aide à l'améliorer." },
  { t: "Défis du mois", d: "Des objectifs concrets pour rester motivé et avancer chaque semaine." },
  { t: "Ressources prêtes à l'emploi", d: "Modèles, checklists et fichiers partagés par la communauté." },
  { t: "Opportunités", d: "Missions, collaborations et clients partagés entre membres." },
];

const compare = [
  ["Une question bloque votre projet", "Vous cherchez seul pendant des jours", "Un membre ou un formateur vous répond"],
  ["Votre motivation baisse", "Vous abandonnez", "Les défis du mois vous remettent en route"],
  ["Vous lancez une offre", "Personne pour vous conseiller", "Des retours concrets avant le lancement"],
  ["Vous cherchez des clients", "Vous partez de zéro", "Des opportunités partagées par le réseau"],
];

const faq = [
  ["Qui peut rejoindre une communauté ?", "Tous les abonnés Okours (Créateur, Créateur Pro et Membre) peuvent rejoindre les communautés."],
  ["Qui peut créer sa propre communauté ?", "Les abonnés au plan Membre. Ils créent leur espace, leurs salons, leurs lives et leurs défis."],
  ["Est-ce comme Discord ?", "Oui dans l'esprit : des serveurs et des salons. Mais tout est sur Okours, avec vos cours, vos produits et vos membres au même endroit."],
  ["Puis-je quitter une communauté ?", "Oui, à tout moment, depuis l'en-tête de la communauté."],
];

export default async function Communautes() {
  const communities = await listCommunities();
  return (
    <>
      <section className="ok-hero ok-hero-sm">
        <div className="ok-hero-text">
          <span className="mk-eyebrow"><b>●</b> Communautés</span>
          <h1 className="ok-hero-title">Ne progressez plus <em>seul.</em></h1>
          <p className="mk-lead">Des espaces privés pour échanger, poser vos questions, suivre des lives et relever des défis avec des créateurs et entrepreneurs comme vous.</p>
          <div className="mk-cta">
            <a href="#espace" className="mk-btn light">Entrer dans l'espace ↓</a>
            <a href="/communautes?creer=1#espace" className="mk-btn ghost">Créer ma communauté</a>
          </div>
        </div>
        <div className="ok-hero-mini" aria-hidden="true">
          <div><strong>{communities.length}</strong><span>communautés actives</span></div>
          <div><strong>6</strong><span>espaces par communauté : fil, salons, lives, défis, ressources, membres</span></div>
          <div><strong>24 h / 24</strong><span>entraide entre membres</span></div>
        </div>
      </section>

      <AdminCommunities />

      {/* L'espace communautaire, pour les abonnés */}
      <section className="mk-section" id="espace">
        <p className="mk-kicker">Votre espace</p>
        <h2 className="mk-h2">Vos communautés.</h2>
        <div style={{ marginTop: 20 }}>
          <SubscribersOnly what="L'espace communautés">
            <CommunityHub initialCommunities={communities} />
          </SubscribersOnly>
        </div>
      </section>

      {/* Annuaire */}
      <section className="mk-section">
        <p className="mk-kicker">Annuaire</p>
        <h2 className="mk-h2">Trouvez votre communauté.</h2>
        <div className="cm-dir">
          {communities.map((c) => (
            <article className="cm-dir-card" key={c.id}>
              <div className="cm-dir-cover"><span>{c.name.split(" ").filter((w) => /^\p{L}/u.test(w)).map((w) => w[0]).join("").slice(0, 2).toUpperCase()}</span></div>
              <div className="cm-dir-body">
                <h3>{c.name}</h3>
                <p className="muted">{c.description}</p>
                <div className="row" style={{ marginTop: "auto" }}>
                  <span className="muted" style={{ fontSize: 13 }}>{c.members > 0 ? `${c.members.toLocaleString("fr-FR")} membres` : "Nouvelle"}</span>
                  <span className="spacer" />
                  <a href="#espace" className="btn">Voir</a>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Avantages */}
      <section className="mk-section">
        <p className="mk-kicker">Ce que vous y trouvez</p>
        <h2 className="mk-h2">Bien plus qu'un groupe de discussion.</h2>
        <div className="ok-values-grid cm-benefits">
          {benefits.map((b) => <div key={b.t}><h3>{b.t}</h3><p>{b.d}</p></div>)}
        </div>
      </section>

      {/* Seul ou avec une communauté */}
      <section className="mk-section">
        <p className="mk-kicker">La différence</p>
        <h2 className="mk-h2">Seul, ou avec une communauté.</h2>
        <div className="cm-compare">
          <div className="cm-compare-row cm-compare-head"><span>Situation</span><span>Seul</span><span>Avec Okours</span></div>
          {compare.map(([s, a, b]) => (
            <div className="cm-compare-row" key={s}><span><b>{s}</b></span><span className="muted">✕ {a}</span><span className="cm-yes">✓ {b}</span></div>
          ))}
        </div>
      </section>

      {/* Créer sa communauté */}
      <section className="ok-final" id="creer">
        <h2>Créez votre propre communauté.</h2>
        <p>Avec le plan Membre, ouvrez votre espace : salons, lives, défis et ressources pour vos clients et vos élèves.</p>
        <div className="mk-cta" style={{ justifyContent: "center" }}>
          <Link href="/abonnement?plan=membre" className="mk-btn light">Prendre le plan Membre</Link>
          <a href="/communautes?creer=1#espace" className="mk-btn ghost">Créer ma communauté</a>
        </div>
      </section>

      {/* Questions fréquentes */}
      <section className="mk-section">
        <p className="mk-kicker">Questions fréquentes</p>
        <h2 className="mk-h2">Vos questions.</h2>
        <div className="cm-faq">
          {faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p className="muted">{a}</p></details>)}
        </div>
      </section>

      <Footer />
    </>
  );
}
