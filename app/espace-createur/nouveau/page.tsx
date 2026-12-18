"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { SubscribersOnly } from "@/components/RoleGates";
import { ProductForm } from "@/components/ProductForm";
import { CourseForm } from "@/components/creator/CourseForm";

const CREATE_TYPES = [
  { id: "produit", icon: "📦", title: "Produit numérique", text: "Ebook, fichiers, templates, licences, bundles : l'acheteur reçoit ses fichiers ou liens." },
  { id: "service", icon: "🤝", title: "Service / coaching", text: "Séance en visio, accompagnement, prestation : vous vendez votre temps ou votre savoir-faire." },
  { id: "formation", icon: "🎓", title: "Formation / cours", text: "Un parcours en leçons (vidéos, audios, ebooks), avec progression et certificat à la fin." },
];

function Nouveau() {
  const type = useSearchParams().get("type");
  const router = useRouter();
  const done = (id: string) => router.push(`/produit/${id}?nouveau=1`);
  const current = CREATE_TYPES.find((t) => t.id === type);

  return (
    <>
      <header className="pg-hero">
        <span className="pg-kicker">Ma boutique</span>
        <h1>{current ? current.title : "Que voulez-vous vendre ?"}</h1>
        <p className="pg-lead">{current ? current.text : "Choisissez le type d'offre. Vous pourrez la modifier à tout moment."}</p>
      </header>
      <SubscribersOnly what="L'ajout de produits">
        {!current ? (
          <div className="nv-grid">
            {CREATE_TYPES.map((t) => (
              <Link key={t.id} href={`/espace-createur/nouveau?type=${t.id}`} className="nv-card">
                <span className="nv-ico" aria-hidden="true">{t.icon}</span>
                <b>{t.title}</b>
                <span className="muted">{t.text}</span>
                <span className="ok-link" style={{ margin: 0 }}>Commencer →</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="nv-form">
            <Link href="/espace-createur/nouveau" className="ok-link" style={{ margin: "0 0 12px" }}>← Changer de type</Link>
            {type === "formation" ? <CourseForm onCreated={done} /> : <ProductForm kind={type === "service" ? "service" : undefined} onCreated={done} />}
          </div>
        )}
      </SubscribersOnly>
    </>
  );
}

export default function Page() {
  return <Suspense fallback={<p className="muted">Chargement…</p>}><Nouveau /></Suspense>;
}
