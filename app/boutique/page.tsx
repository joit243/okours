import { ActionButton } from "@/components/ActionButton";
import { getStoreProducts } from "@/lib/chariow";
import { formatPrice } from "@/lib/data";
import { AdminProducts } from "@/components/AdminTools";

export default async function Boutique() {
  const products = await getStoreProducts();
  return (
    <>
      <header className="pg-hero"><span className="pg-kicker">Okours academy</span><h1>Boutique</h1><p className="pg-lead">Vendez vos produits numériques et vos services, payés par Mobile Money.</p></header>
      <AdminProducts />
      <div className="grid">
        {products.map((p) => (
          <article className="card" key={p.id}>
            <div className="thumb"><span>{p.type}</span></div>
            <div><h3>{p.title}</h3><p className="muted" style={{ fontSize: 13 }}>Stock : {p.stock}</p></div>
            <div className="row" style={{ marginTop: "auto" }}>
              <span className="price">{formatPrice(p.price)}</span>
              <span className="spacer" />
              <ActionButton idle="Ajouter" done="Dans le panier" />
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
