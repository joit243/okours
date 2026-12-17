import { CommunityHub } from "@/components/CommunityHub";
import { listCommunities } from "@/lib/repo";

// Les serveurs sont créés par les membres du plan Membre. Le contrôle d'accès
// sera fait côté serveur une fois l'authentification branchée.
export default async function Communautes() {
  const communities = await listCommunities();
  return (
    <>
      <div className="section-head">
        <div><h1>Communautés</h1><p>Des serveurs par thème, comme sur Discord, créés et animés sur Okours.</p></div>
      </div>
      <CommunityHub canCreate={true} initialCommunities={communities} />
    </>
  );
}
