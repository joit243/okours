"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import type { Community } from "@/lib/data";
import { getSupabase } from "@/lib/supabase";
import { useRole } from "@/lib/roles";

/*
 * Portail de communauté : un serveur = un espace avec fil d'actualité, salons de discussion,
 * lives, défis du mois, ressources et membres. Création réservée au plan Membre (et à l'admin).
 * La création de serveur est enregistrée en base ; publications et messages restent locaux pour l'instant.
 */

type Channel = { id: string; name: string };
type Server = Community & { channels: Channel[]; owner: string };
type Message = { id: number; author: string; text: string };
type Post = { id: number; author: string; tag: string; text: string; likes: number; comments: number; liked?: boolean };
type Tab = "fil" | "discussions" | "lives" | "defis" | "ressources" | "membres";

const TABS: { id: Tab; label: string }[] = [
  { id: "fil", label: "Fil d'actualité" },
  { id: "discussions", label: "Discussions" },
  { id: "lives", label: "Lives" },
  { id: "defis", label: "Défis du mois" },
  { id: "ressources", label: "Ressources" },
  { id: "membres", label: "Membres" },
];
const POST_TAGS = ["Question", "Victoire", "Retour demandé", "Opportunité"];

// Aucune donnée fictive : le contenu vient des membres et des animateurs.
const seedPosts: Post[] = [];
const seedMessages: Record<string, Message[]> = {};
const lives: { day: string; date: string; title: string; host: string; time: string }[] = [];
const challenges: { title: string; done: number; people: number }[] = [];
const resources: { kind: string; title: string }[] = [];
const memberBoard: { name: string; points: number; role: string }[] = [];

const initials = (n: string) => n.split(" ").filter((w) => /^\p{L}/u.test(w)).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

export function CommunityHub({ initialCommunities }: { initialCommunities: Community[] }) {
  const { profile, view, user } = useRole();
  const me = profile?.full_name || "Vous";
  const canCreate = view === "admin" || (view !== "visiteur" && profile?.role === "membre");

  const [servers, setServers] = useState<Server[]>(initialCommunities.map((c) => ({
    ...c, owner: "",
    channels: [{ id: "general", name: "général" }, { id: "annonces", name: "annonces" }, { id: "entraide", name: "entraide" }],
  })));
  const [activeId, setActiveId] = useState(servers[0]?.id ?? "");
  const [tab, setTab] = useState<Tab>("fil");
  const [channelId, setChannelId] = useState("general");
  const [posts, setPosts] = useState<Post[]>(seedPosts);
  const [postText, setPostText] = useState("");
  const [postTag, setPostTag] = useState(POST_TAGS[0]);
  const [messages, setMessages] = useState<Record<string, Message[]>>(seedMessages);
  const [draft, setDraft] = useState("");
  const [joined, setJoined] = useState<Record<string, boolean>>({});
  const [creating, setCreating] = useState(false);
  const [reminders, setReminders] = useState<Record<string, boolean>>({});
  const [opened, setOpened] = useState<string | null>(null);
  const isUuid = (id: string) => /^[0-9a-f-]{36}$/.test(id);

  // ?creer=1 ouvre directement le formulaire de création.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("creer")) setCreating(true);
  }, []);

  // Communautés réellement en base : on lit les adhésions de l'utilisateur.
  useEffect(() => {
    const c = getSupabase();
    if (!c || !user) return;
    c.from("memberships").select("community_id").eq("user_id", user.id).then(({ data }) => {
      const m: Record<string, boolean> = {};
      for (const row of (data ?? []) as { community_id: string }[]) m[row.community_id] = true;
      setJoined((j) => ({ ...m, ...j }));
    });
  }, [user]);

  async function toggleJoin(id: string) {
    const next = !joined[id];
    setJoined({ ...joined, [id]: next });
    const c = getSupabase();
    if (!c || !user || !isUuid(id)) return;
    const { error } = next
      ? await c.from("memberships").insert({ community_id: id, user_id: user.id })
      : await c.from("memberships").delete().eq("community_id", id).eq("user_id", user.id);
    if (error) { setJoined({ ...joined, [id]: !next }); setError(error.message); }
  }
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [error, setError] = useState<string | null>(null);

  const server = servers.find((s) => s.id === activeId) ?? servers[0];
  if (!server) {
    return (
      <div className="cm-create" style={{ maxWidth: 640 }}>
        <h3>Aucune communauté pour le moment</h3>
        <p className="muted">Les communautés créées sur Okours apparaîtront ici.{canCreate ? " Créez la première pour réunir vos clients et vos élèves." : ""}</p>
        {canCreate ? (
          <form onSubmit={createServer} style={{ display: "grid", gap: 10 }}>
            <input className="field" placeholder="Nom de la communauté" value={newName} onChange={(e) => setNewName(e.target.value)} aria-label="Nom" />
            <input className="field" placeholder="À qui s'adresse-t-elle ?" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} aria-label="Description" />
            {error && <p role="alert" style={{ color: "#c0392b", fontSize: 13 }}>{error}</p>}
            <div><button className="btn primary" type="submit">Créer la communauté</button></div>
          </form>
        ) : <Link href="/abonnement?plan=membre" className="btn primary">Créer une communauté avec le plan Membre</Link>}
      </div>
    );
  }
  const chanKey = `${server.id}/${channelId}`;
  const chat = messages[chanKey] ?? (server.id === servers[0]?.id ? messages[channelId] ?? [] : []);

  async function createServer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return setError("Donnez un nom à votre communauté.");
    let id = `s${Date.now()}`;
    const supabase = getSupabase();
    if (supabase && user) {
      const { data, error: cErr } = await supabase.from("communities").insert({ owner_id: user.id, name, description: newDesc.trim() }).select("id").single();
      if (cErr || !data) return setError(cErr?.message ?? "Création impossible.");
      id = data.id;
      await supabase.from("channels").insert({ community_id: id, name: "général" });
      await supabase.from("memberships").insert({ community_id: id, user_id: user.id });
    }
    setServers([...servers, { id, name, description: newDesc.trim(), members: 1, owner: me, channels: [{ id: "general", name: "général" }] }]);
    setActiveId(id);
    setJoined({ ...joined, [id]: true });
    setTab("fil");
    setNewName(""); setNewDesc(""); setError(null); setCreating(false);
  }

  function publish(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!postText.trim()) return;
    setPosts([{ id: Date.now(), author: me, tag: postTag, text: postText.trim(), likes: 0, comments: 0 }, ...posts]);
    setPostText("");
  }

  function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setMessages({ ...messages, [chanKey]: [...chat, { id: Date.now(), author: me, text }] });
    setDraft("");
  }

  const isMember = joined[server.id] || server.owner === me;

  return (
    <div className="cm-portal">
      {/* Barre des serveurs, façon Discord */}
      <nav className="cm-rail" aria-label="Vos communautés">
        {servers.map((s) => (
          <button key={s.id} className={s.id === server.id ? "cm-srv on" : "cm-srv"} onClick={() => { setActiveId(s.id); setTab("fil"); setChannelId("general"); }} title={s.name} aria-label={s.name}>
            {initials(s.name)}
          </button>
        ))}
        <button className="cm-srv cm-add" onClick={() => setCreating(!creating)} title="Créer une communauté" aria-label="Créer une communauté">+</button>
      </nav>

      <div className="cm-main">
        {creating && !canCreate && (
          <div className="cm-create">
            <h3>Créer votre communauté</h3>
            <p className="muted">La création de communautés est incluse dans le plan Membre (109 $ / mois) : serveur, salons, lives, défis et ressources pour vos clients.</p>
            <div className="row"><Link href="/abonnement?plan=membre" className="btn primary">Passer au plan Membre</Link><button className="btn" type="button" onClick={() => setCreating(false)}>Fermer</button></div>
          </div>
        )}
        {creating && canCreate && (
          <form onSubmit={createServer} className="cm-create">
            <h3>Créer une communauté</h3>
            <input className="field" placeholder="Nom de la communauté" value={newName} onChange={(e) => setNewName(e.target.value)} aria-label="Nom" />
            <input className="field" placeholder="À qui s'adresse-t-elle ?" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} aria-label="Description" />
            {error && <p role="alert" style={{ color: "#c0392b", fontSize: 13 }}>{error}</p>}
            <div className="row"><button className="btn primary" type="submit">Créer</button><button className="btn" type="button" onClick={() => setCreating(false)}>Annuler</button></div>
          </form>
        )}

        {/* En-tête de l'espace */}
        <header className="cm-cover">
          <div className="cm-cover-logo">{initials(server.name)}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2>{server.name}</h2>
            <p>{server.description}</p>
            <p className="cm-cover-meta">{server.members > 0 ? `${server.members.toLocaleString("fr-FR")} membres` : "Nouvelle communauté"}{server.owner && ` · Animée par ${server.owner}`}</p>
          </div>
          <button className={isMember ? "btn on" : "btn primary"} onClick={() => toggleJoin(server.id)} disabled={server.owner === me}>
            {isMember ? "Membre ✓ · Quitter" : "Rejoindre"}
          </button>
        </header>

        <div className="cm-tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? "cm-tab on" : "cm-tab"} onClick={() => setTab(t.id)}>{t.label}</button>
          ))}
        </div>

        <div className="cm-body">
          <div className="cm-content">
            {tab === "fil" && (
              <>
                <form className="cm-composer" onSubmit={publish}>
                  <div className="ck-avatar">{initials(me)}</div>
                  <div style={{ flex: 1, display: "grid", gap: 10 }}>
                    <textarea className="field" rows={2} placeholder="Partagez une question, une victoire, un projet…" value={postText} onChange={(e) => setPostText(e.target.value)} aria-label="Nouvelle publication" />
                    <div className="row" style={{ flexWrap: "wrap" }}>
                      {POST_TAGS.map((t) => <button type="button" key={t} className={postTag === t ? "ck-chip on" : "ck-chip"} onClick={() => setPostTag(t)}>{t}</button>)}
                      <span className="spacer" />
                      <button className="btn primary" type="submit">Publier</button>
                    </div>
                  </div>
                </form>
                {posts.length === 0 && <p className="muted">Aucune publication pour le moment. Soyez le premier à écrire.</p>}
                {posts.map((p) => (
                  <article className="cm-post" key={p.id}>
                    <div className="row"><div className="ck-avatar">{initials(p.author)}</div><b>{p.author}</b><span className="cm-tag">{p.tag}</span></div>
                    <p>{p.text}</p>
                    <div className="cm-post-actions">
                      <button className={p.liked ? "on" : ""} onClick={() => setPosts(posts.map((x) => x.id === p.id ? { ...x, liked: !x.liked, likes: x.likes + (x.liked ? -1 : 1) } : x))}>♥ {p.likes}</button>
                      <span>💬 {p.comments} réponses</span>
                    </div>
                  </article>
                ))}
              </>
            )}

            {tab === "discussions" && (
              <div className="cm-chat">
                <div className="cm-channels">
                  {server.channels.map((c) => <button key={c.id} className={c.id === channelId ? "on" : ""} onClick={() => setChannelId(c.id)}># {c.name}</button>)}
                </div>
                <div className="cm-chat-main">
                  <div className="messages">
                    {chat.length ? chat.map((m) => (
                      <div className="msg" key={m.id}>
                        <div className="ck-avatar">{initials(m.author)}</div>
                        <div><b>{m.author}</b><p>{m.text}</p></div>
                      </div>
                    )) : <p className="muted">Aucun message dans ce salon. Lancez la conversation.</p>}
                  </div>
                  <form onSubmit={send} className="row" style={{ marginTop: 12 }}>
                    <input className="field" style={{ flex: 1 }} placeholder={`Écrire dans #${server.channels.find((c) => c.id === channelId)?.name ?? "général"}`} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Message" />
                    <button className="btn primary" type="submit">Envoyer</button>
                  </form>
                </div>
              </div>
            )}

            {tab === "lives" && (
              <div className="cm-list">
                {lives.length === 0 && <p className="muted">Aucun live programmé pour le moment.</p>}
                {lives.map((l) => (
                  <div className="cm-event" key={l.title}>
                    <div className="cm-date"><span>{l.day}</span><strong>{l.date}</strong></div>
                    <div style={{ flex: 1 }}><b>{l.title}</b><p className="muted">{l.host} · {l.time}</p></div>
                    <button className={reminders[l.title] ? "btn on" : "btn"} onClick={() => setReminders({ ...reminders, [l.title]: !reminders[l.title] })}>{reminders[l.title] ? "Rappel activé ✓" : "Me rappeler"}</button>
                  </div>
                ))}
              </div>
            )}

            {tab === "defis" && (
              <div className="cm-list">
                {challenges.length === 0 && <p className="muted">Aucun défi en cours pour le moment.</p>}
                {challenges.map((c) => (
                  <div className="cm-challenge" key={c.title}>
                    <div className="row"><b>{c.title}</b><span className="spacer" /><span className="muted">{c.people} participants</span></div>
                    <div className="ok-progress"><span style={{ width: `${c.done}%` }} /></div>
                    <p className="muted" style={{ fontSize: 13 }}>{c.done} % des participants ont terminé</p>
                  </div>
                ))}
              </div>
            )}

            {tab === "ressources" && (
              <div className="cm-res">
                {resources.length === 0 && <p className="muted">L'animateur n'a pas encore partagé de ressource.</p>}
                {resources.map((r) => (
                  <div className="cm-res-item" key={r.title}><span className="cm-tag">{r.kind}</span><b>{r.title}</b>
                    <button className="btn" onClick={() => setOpened(opened === r.title ? null : r.title)}>{opened === r.title ? "Fermer" : "Ouvrir"}</button>
                    {opened === r.title && <p className="muted" style={{ fontSize: 13 }}>Les fichiers sont ajoutés par l'animateur de la communauté. Celui-ci sera bientôt disponible au téléchargement.</p>}
                  </div>
                ))}
              </div>
            )}

            {tab === "membres" && (
              <div className="adm-table">
                <div className="adm-row adm-head"><span>Membre</span><span>Rôle</span><span>Points</span><span>Rang</span></div>
                {memberBoard.length === 0 && <div className="adm-row"><span className="muted">Le classement apparaîtra avec l'activité des membres.</span></div>}
                {memberBoard.map((m, i) => (
                  <div className="adm-row" key={m.name}>
                    <span className="row"><span className="ck-avatar">{initials(m.name)}</span><b>{m.name}</b></span>
                    <span>{m.role}</span>
                    <span>{m.points.toLocaleString("fr-FR")}</span>
                    <span>{i < 3 ? ["🥇", "🥈", "🥉"][i] : `#${i + 1}`}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Colonne latérale : prochain live, défi, meilleurs membres */}
          <aside className="cm-side">
            <div className="cm-card">
              <h4>Prochain live</h4>
              {lives[0] ? <><b>{lives[0].title}</b><p className="muted">{lives[0].day} {lives[0].date} · {lives[0].time}</p></> : <p className="muted">Aucun live programmé.</p>}
            </div>
            <div className="cm-card">
              <h4>Défi du mois</h4>
              {challenges[0] ? <><b>{challenges[0].title}</b><div className="ok-progress" style={{ marginTop: 8 }}><span style={{ width: `${challenges[0].done}%` }} /></div></> : <p className="muted">Aucun défi en cours.</p>}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
