import { ActionButton } from "@/components/ActionButton";
import { members } from "@/lib/data";
import { AdminSubscriptions, AdminUsers } from "@/components/AdminTools";
import { SubscribersOnly } from "@/components/RoleGates";

export default function Reseau() {
  return (
    <>
      <header className="pg-hero"><span className="pg-kicker">Okours academy</span><h1>Réseau</h1><p className="pg-lead">Trouvez des personnes à qui parler, collaborer ou demander conseil.</p></header>
      <SubscribersOnly what="Le réseau">
      <AdminSubscriptions />
      <AdminUsers />
      <div className="grid">
        {members.map((m) => (
          <article className="card" key={m.id}>
            <div className="row">
              <div className="avatar">{m.name.split(" ").map((w) => w[0]).join("")}</div>
              <div><h3>{m.name}</h3><p className="muted" style={{ fontSize: 13 }}>{m.role} · {m.city}</p></div>
            </div>
            <div className="tags">{m.skills.map((s) => <span className="tag" key={s}>{s}</span>)}</div>
            <ActionButton idle="Se connecter" done="Demande envoyée" className="btn" />
          </article>
        ))}
      </div>
      </SubscribersOnly>
    </>
  );
}
