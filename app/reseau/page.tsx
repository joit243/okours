import { NetworkList } from "@/components/NetworkList";
import { AdminSubscriptions, AdminUsers } from "@/components/AdminTools";
import { SubscribersOnly } from "@/components/RoleGates";

export default function Reseau() {
  return (
    <>
      <header className="pg-hero"><span className="pg-kicker">Okours academy</span><h1>Réseau</h1><p className="pg-lead">Trouvez des personnes à qui parler, collaborer ou demander conseil.</p></header>
      <SubscribersOnly what="Le réseau">
      <AdminSubscriptions />
      <AdminUsers />
      <NetworkList />
      </SubscribersOnly>
    </>
  );
}
