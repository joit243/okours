import Link from "next/link";
import { SubscribersOnly } from "@/components/RoleGates";
import { StoreForm } from "@/components/creator/StoreForm";

export default function ModifierBoutique() {
  return (
    <>
      <header className="pg-hero"><span className="pg-kicker">Ma boutique</span><h1>Présentation de ma boutique</h1><p className="pg-lead">Nom, slogan, logo, couleur, moyens de paiement et contact WhatsApp.</p></header>
      <SubscribersOnly what="La gestion de boutique">
        <Link href="/ma-boutique" className="ok-link" style={{ margin: "0 0 12px" }}>← Retour à ma boutique</Link>
        <div className="nv-form"><StoreForm /></div>
      </SubscribersOnly>
    </>
  );
}
