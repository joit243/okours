"use client";

import { useState, type FormEvent } from "react";
import type { Community } from "@/lib/data";
import { getSupabase } from "@/lib/supabase";
import { useSessionUser } from "@/lib/session";
import { useRole } from "@/lib/roles";

type Channel = { id: string; name: string };
type Server = Community & { channels: Channel[]; owner: string };
type Message = { id: number; author: string; text: string };

const seed: Server[] = [
  { id: "k1", name: "Entrepreneurs Okours", description: "Chiffres, retours d'expérience et entraide.", members: 1284, owner: "Awa Diallo",
    channels: [{ id: "general", name: "général" }, { id: "annonces", name: "annonces" }, { id: "ventes", name: "ventes" }] },
  { id: "k2", name: "Créateurs de contenu", description: "Montage, scripts, miniatures et publication.", members: 846, owner: "Jooel",
    channels: [{ id: "montage", name: "montage" }, { id: "scripts", name: "scripts" }] },
];

const seedMessages: Record<string, Message[]> = {
  "k1/general": [{ id: 1, author: "Kofi Mensah", text: "Qui accepte déjà Orange Money et Wave sur une même page de paiement ?" }],
  "k2/montage": [{ id: 2, author: "Jooel", text: "Je cherche des retours sur un script de 60 secondes." }],
};

// Serveurs de communauté (réservés au plan Membre). Données locales : la persistance viendra avec la base de données.
export function CommunityHub({ initialCommunities }: { initialCommunities?: Community[] }) {
  // Créer un serveur : plan Membre, ou admin.
  const { profile, view } = useRole();
  const canCreate = view === "admin" || (view !== "visiteur" && profile?.role === "membre");
  const initial: Server[] = initialCommunities
    ? initialCommunities.map((c) => ({ ...c, owner: "", channels: [{ id: "general", name: "général" }] }))
    : seed;
  const [servers, setServers] = useState<Server[]>(initial);
  const [activeId, setActiveId] = useState(initial[0]?.id ?? "");
  const [channelId, setChannelId] = useState(initial[0]?.channels[0].id ?? "general");
  const [messages, setMessages] = useState<Record<string, Message[]>>(seedMessages);
  const [draft, setDraft] = useState("");
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { user } = useSessionUser();

  const server = servers.find((s) => s.id === activeId) ?? initial[0];
  if (!server) return <p className="muted">Aucune communauté pour le moment.</p>;
  const key = `${server.id}/${channelId}`;
  const list = messages[key] ?? [];

  async function createServer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!newName.trim()) return setError("Donnez un nom à votre serveur.");
    const supabase = getSupabase();
    if (supabase && user) {
      // Mode base de données : serveur, salon général et adhésion du créateur.
      const { data: community, error: cErr } = await supabase.from("communities")
        .insert({ owner_id: user.id, name: newName.trim(), description: newDesc.trim() }).select("id").single();
      if (cErr || !community) return setError(cErr?.message ?? "Création impossible.");
      await supabase.from("channels").insert({ community_id: community.id, name: "général" });
      await supabase.from("memberships").insert({ community_id: community.id, user_id: user.id });
      setServers([...servers, { id: community.id, name: newName.trim(), description: newDesc.trim(), members: 1, owner: user.email ?? "Vous",
        channels: [{ id: "general", name: "général" }] }]);
      setActiveId(community.id);
      setChannelId("general");
      setNewName("");
      setNewDesc("");
      setError(null);
      return;
    }
    const id = `s${Date.now()}`;
    const s: Server = { id, name: newName.trim(), description: newDesc.trim(), members: 1, owner: "Jooel",
      channels: [{ id: "general", name: "général" }] };
    setServers([...servers, s]);
    setActiveId(id);
    setChannelId("general");
    setNewName("");
    setNewDesc("");
    setError(null);
  }

  // Les messages restent locaux pour l'instant : l'écriture dans la table messages viendra ensuite.
  function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setMessages({ ...messages, [key]: [...list, { id: Date.now(), author: "Jooel", text }] });
    setDraft("");
  }

  return (
    <div className="hub">
      <aside className="panel hub-servers">
        <h3>Serveurs</h3>
        <div className="stack">
          {servers.map((s) => (
            <button key={s.id} className={s.id === activeId ? "btn on" : "btn"} onClick={() => { setActiveId(s.id); setChannelId(s.channels[0].id); }}>
              # {s.name}
            </button>
          ))}
        </div>

        {canCreate ? (
          <form onSubmit={createServer} className="stack" style={{ marginTop: 16 }} noValidate>
            <h3>Créer un serveur</h3>
            <input className="field" placeholder="Nom du serveur" value={newName} onChange={(e) => setNewName(e.target.value)} aria-label="Nom du serveur" />
            <input className="field" placeholder="Description" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} aria-label="Description" />
            {error && <p role="alert" style={{ color: "#c0392b", fontSize: 13 }}>{error}</p>}
            <button className="btn primary" type="submit">Créer</button>
          </form>
        ) : (
          <p className="muted" style={{ marginTop: 16, fontSize: 13 }}>La création de serveurs est réservée au plan Membre.</p>
        )}
      </aside>

      <section className="panel hub-chat">
        <div className="hub-head">
          <div>
            <h2>{server.name}</h2>
            <p className="muted" style={{ fontSize: 13 }}>{server.members.toLocaleString("fr-FR")} membres · Propriétaire : {server.owner}</p>
          </div>
        </div>
        <div className="chips" style={{ margin: "12px 0" }}>
          {server.channels.map((c) => (
            <button key={c.id} className={c.id === channelId ? "chip on" : "chip"} onClick={() => setChannelId(c.id)}>#{c.name}</button>
          ))}
        </div>
        <div className="messages">
          {list.length ? list.map((m) => (
            <div className="msg" key={m.id}>
              <div className="avatar" style={{ width: 34, height: 34, fontSize: 12 }}>{m.author.split(" ").map((w) => w[0]).join("")}</div>
              <div><b>{m.author}</b><p>{m.text}</p></div>
            </div>
          )) : <p className="muted">Aucun message dans ce salon.</p>}
        </div>
        <form onSubmit={send} className="row" style={{ marginTop: 12 }}>
          <input className="field" style={{ flex: 1 }} placeholder={`Écrire dans #${server.channels.find((c) => c.id === channelId)?.name}`} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Message" />
          <button className="btn primary" type="submit">Envoyer</button>
        </form>
      </section>
    </div>
  );
}
