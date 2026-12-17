import { plans } from "@/lib/plans";
import { getStoreProducts } from "@/lib/chariow";
import { formatPrice } from "@/lib/data";
import { formatMoney } from "@/lib/currency";
import { ProductForm } from "@/components/ProductForm";

// Espace créateur. L'abonnement et les paiements seront branchés sur la base de données
// et l'authentification ; pour l'instant la page montre la structure avec des données d'exemple.
export default async function EspaceCreateur() {
  const products = await getStoreProducts();
  const current = plans.find((p) => p.id === "createur")!;
  return (
    <>
      <header className="pg-hero"><span className="pg-kicker">Okours academy</span><h1>Espace créateur</h1><p className="pg-lead">Vos produits, vos paiements et votre abonnement.</p></header>

      <div className="grid">
        <section className="panel">
          <h3>Abonnement</h3>
          <p className="muted" style={{ margin: "8px 0" }}>Formule : {current.name}</p>
          <p className="price">{formatMoney(current.monthlyPriceUsd, "USD")} / mois</p>
          <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>Commission Okours : 2 % sur chaque vente.</p>
        </section>

        <section className="panel">
          <h3>Paiements</h3>
          <p className="muted" style={{ margin: "8px 0" }}>Plan Créateur : Okours gère vos encaissements. Les paiements passent par Chariow.</p>
          <p className="muted" style={{ fontSize: 13 }}>Non connecté à un compte pour l'instant.</p>
        </section>
      </div>

      <div className="section-head"><div><h2>Ajouter un produit</h2></div></div>
      <ProductForm />

      <div className="section-head"><div><h2>Mes produits</h2><p>Publiez un produit pour le rendre visible dans la boutique.</p></div></div>
      <div className="grid">
        {products.map((p) => (
          <article className="card" key={p.id}>
            <div className="thumb"><span>{p.type}</span></div>
            <h3>{p.title}</h3>
            <div className="row" style={{ marginTop: "auto" }}>
              <span className="price">{formatPrice(p.price)}</span>
              <span className="spacer" />
              <span className="tag">Brouillon</span>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
