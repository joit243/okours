import { plans } from "@/lib/plans";
import { formatMoney } from "@/lib/currency";
import { ProductForm } from "@/components/ProductForm";
import { CreatorDashboard } from "@/components/CreatorDashboard";
import { SubscribersOnly } from "@/components/RoleGates";

// Tableau de bord du créateur : ventes, acheteurs, produits. Réservé aux abonnés.
export default function EspaceCreateur() {
  const current = plans.find((p) => p.id === "createur")!;
  return (
    <>
      <header className="pg-hero"><span className="pg-kicker">Okours academy</span><h1>Tableau de bord</h1><p className="pg-lead">Vos ventes, vos acheteurs et vos produits.</p></header>

      <SubscribersOnly what="Le tableau de bord créateur">
        <CreatorDashboard />

        <div className="section-head"><div><h2>Ajouter un produit</h2></div></div>
        <ProductForm />

        <div className="grid" style={{ marginTop: 24 }}>
          <section className="panel">
            <h3>Abonnement</h3>
            <p className="muted" style={{ margin: "8px 0" }}>À partir de {formatMoney(current.monthlyPriceUsd, "USD")} / mois</p>
            <p className="muted" style={{ fontSize: 13 }}>Commission Okours : 2 % sur chaque vente.</p>
          </section>
          <section className="panel">
            <h3>Paiements</h3>
            <p className="muted" style={{ margin: "8px 0" }}>Les paiements passent par Chariow (Mobile Money). Le branchement sera activé dès réception de la clé API.</p>
          </section>
        </div>
      </SubscribersOnly>
    </>
  );
}
