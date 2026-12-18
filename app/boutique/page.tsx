import Link from "next/link";
import { getStoreProducts } from "@/lib/chariow";
import { AdminProducts, AdminStores } from "@/components/AdminTools";
import { ShopExplorer } from "@/components/marketing/ShopExplorer";
import { StoreDirectory } from "@/components/StoreDirectory";
import { Footer } from "@/components/marketing/Footer";
import { SALES_COMMISSION_RATE } from "@/lib/plans";

// Toujours lire la base : un produit publié doit apparaître tout de suite.
export const dynamic = "force-dynamic";

const sellFeatures = [
  { t: "Publiez en quelques minutes", d: "Titre, prix, fichier : votre produit est prêt à être vendu." },
  { t: "Encaissez localement", d: "Mobile Money et carte bancaire, avec les paiements Chariow." },
  { t: "Prix dans la devise du client", d: "Chaque acheteur voit le prix converti dans sa monnaie." },
  { t: "Suivez vos ventes", d: "Qui a acheté, combien vous avez gagné, depuis votre tableau de bord." },
  { t: "Vos propres moyens de paiement", d: "Avec Créateur Pro, branchez vos propres comptes d'encaissement." },
  { t: "Vendez à votre communauté", d: "Avec le plan Membre, proposez vos produits à vos membres." },
];

const tags = ["Ebooks", "Templates Canva", "Presets", "Modèles Notion", "Musiques", "Coaching", "Licences", "Plugins", "Bundles", "Formations", "Polices", "Mockups"];

export default async function Boutique() {
  const products = await getStoreProducts();
  return (
    <>
      <section className="ok-hero">
        <div className="ok-hero-text">
          <span className="mk-eyebrow"><b>●</b> Boutique</span>
          <h1 className="ok-hero-title">Les produits numériques <em>des créateurs.</em></h1>
          <p className="mk-lead">Ebooks, templates, licences, coaching : achetez directement auprès des créateurs, et payez par Mobile Money ou par carte.</p>
          <div className="mk-cta">
            <a href="#catalogue" className="mk-btn light">Explorer les produits ↓</a>
            <a href="#boutiques" className="mk-btn ghost">Voir les boutiques</a>
            <Link href="/ma-boutique" className="mk-btn ghost">Ouvrir ma boutique</Link>
          </div>
        </div>
        <div className="ok-hero-visual" aria-hidden="true">
          <div className="sh-mock">
            <div className="sh-mock-cover"><span>EBOOK</span></div>
            <b>Guide : vendre en FCFA</b>
            <p>par votre boutique</p>
            <div className="sh-mock-pay">
              <span>Mobile Money</span><span>Carte</span>
            </div>
            <div className="sh-mock-btn">Payer 3 000 FCFA</div>
          </div>
          <div className="ok-float f1"><span className="ok-dot ok-green" /> Paiement reçu <b>+3 000 FCFA</b></div>
          <div className="ok-float f2"><span className="ok-dot" /> Lien de téléchargement envoyé</div>
        </div>
      </section>

      <AdminProducts />
      <AdminStores />

      <section className="mk-section" id="boutiques">
        <p className="mk-kicker">Boutiques</p>
        <h2 className="mk-h2">Les boutiques des créateurs.</h2>
        <p className="mk-sub">Chaque créateur a sa vitrine : sa présentation, ses produits et ses moyens de paiement.</p>
        <StoreDirectory />
      </section>

      <section className="mk-section" id="catalogue">
        <p className="mk-kicker">Catalogue</p>
        <h2 className="mk-h2">Trouvez ce qu'il vous faut.</h2>
        <ShopExplorer products={products} />
      </section>

      <section className="sh-pay">
        <div>
          <p className="mk-kicker">Paiement</p>
          <h2 className="mk-h2">Payez comme vous en avez l'habitude.</h2>
          <p className="mk-sub">Les paiements passent par Chariow : Mobile Money et carte bancaire, dans votre devise.</p>
        </div>
        <div className="sh-pay-list">
          <div><strong>Mobile Money</strong><span>Selon les opérateurs disponibles dans votre pays</span></div>
          <div><strong>Carte bancaire</strong><span>Visa, Mastercard</span></div>
          <div><strong>Votre devise</strong><span>Prix convertis automatiquement</span></div>
        </div>
      </section>

      <section className="mk-ticker" aria-label="Ce qui se vend sur Okours">
        <div className="mk-ticker-track">
          {tags.concat(tags).map((t, i) => <span key={i}>{t}</span>)}
        </div>
      </section>

      <section className="mk-section">
        <p className="mk-kicker">Vendre sur Okours</p>
        <h2 className="mk-h2">Votre boutique, sans complication.</h2>
        <p className="mk-sub">Une commission de {SALES_COMMISSION_RATE * 100} % sur les ventes, rien de plus. Choisissez l'abonnement qui vous correspond.</p>
        <div className="ok-values-grid cm-benefits">
          {sellFeatures.map((f) => <div key={f.t}><h3>{f.t}</h3><p>{f.d}</p></div>)}
        </div>
      </section>

      <section className="mk-section">
        <p className="mk-kicker">Comment vendre</p>
        <h2 className="mk-h2">Trois étapes pour votre première vente.</h2>
        <div className="ok-steps">
          <div className="ok-step"><span>01</span><h3>Choisissez un abonnement</h3><p>Créateur, Créateur Pro ou Membre, selon vos besoins.</p></div>
          <div className="ok-step"><span>02</span><h3>Ajoutez vos produits</h3><p>Depuis votre tableau de bord, en quelques minutes.</p></div>
          <div className="ok-step"><span>03</span><h3>Partagez et encaissez</h3><p>Vos clients paient par Mobile Money ou carte, vous suivez chaque vente.</p></div>
        </div>
      </section>

      <section className="ok-final">
        <h2>Ouvrez votre boutique aujourd'hui.</h2>
        <p>Vendez vos ebooks, templates, licences et séances de coaching partout dans le monde.</p>
        <div className="mk-cta" style={{ justifyContent: "center" }}>
          <Link href="/ma-boutique" className="mk-btn light">Ouvrir ma boutique</Link>
          <a href="#catalogue" className="mk-btn ghost">Voir les produits</a>
        </div>
      </section>

      <Footer />
    </>
  );
}
