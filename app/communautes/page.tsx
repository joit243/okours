import { CommunityHub } from "@/components/CommunityHub";
import { listCommunities } from "@/lib/repo";
import { AdminCommunities } from "@/components/AdminTools";
import { SubscribersOnly } from "@/components/RoleGates";

// Les serveurs sont créés par les membres du plan Membre. Le contrôle d'accès
// sera fait côté serveur une fois l'authentification branchée.
export default async function Communautes() {
  const communities = await listCommunities();
  return (
    <>
      <header className="pg-hero"><span className="pg-kicker">Okours academy</span><h1>Communautés</h1><p className="pg-lead">Des serveurs par thème, comme sur Discord, créés et animés sur Okours.</p></header>
      <SubscribersOnly what="L'espace communautés">
        <AdminCommunities />
        <CommunityHub initialCommunities={communities} />
      </SubscribersOnly>
    </>
  );
}
