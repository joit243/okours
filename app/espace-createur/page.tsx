import { SubscribersOnly } from "@/components/RoleGates";
import { CreatorWorkspace } from "@/components/creator/CreatorWorkspace";

// Tableau de bord du créateur : ventes, boutique, produits, cours. Réservé aux abonnés.
export default function EspaceCreateur() {
  return (
    <>
      <header className="pg-hero"><span className="pg-kicker">Okours academy</span><h1>Tableau de bord</h1><p className="pg-lead">Vos ventes, votre boutique, vos produits et vos cours.</p></header>
      <SubscribersOnly what="Le tableau de bord créateur">
        <CreatorWorkspace />
      </SubscribersOnly>
    </>
  );
}
