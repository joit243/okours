"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";

type Cert = { code: string; learner_name: string; course_title: string; trainer_name: string | null; issued_at: string };

/** Certificat Okours : vérifiable publiquement par son code, téléchargeable en PDF (impression). */
export default function Certificat() {
  const { code } = useParams<{ code: string }>();
  const [c, setC] = useState<Cert | null | undefined>(undefined);
  const [url, setUrl] = useState("");

  useEffect(() => {
    setUrl(window.location.href);
    getSupabase()?.rpc("verify_certificate", { c: code }).then(({ data }) => setC(((data ?? []) as Cert[])[0] ?? null), () => setC(null));
  }, [code]);

  if (c === undefined) return <p className="muted">Vérification du certificat…</p>;
  if (c === null) {
    return (
      <section className="pay-status">
        <span className="pg-kicker">Certificat</span><h1>Certificat introuvable</h1>
        <p>Aucun certificat Okours ne porte le code « {code} ». Vérifiez le code saisi.</p>
        <Link className="btn" href="/">Retour à l'accueil</Link>
      </section>
    );
  }
  const date = new Date(c.issued_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="cert-wrap">
      <div className="cert-actions">
        <span className="sub-ok">✓ Certificat authentique, délivré par Okours academy le {date}.</span>
        <button className="btn primary" onClick={() => window.print()}>Télécharger en PDF</button>
        <button className="btn" onClick={() => navigator.clipboard?.writeText(url)}>Copier le lien de vérification</button>
      </div>
      <p className="muted cert-tip">Astuce : dans la fenêtre qui s'ouvre, choisissez « Enregistrer au format PDF ».</p>

      <article className="cert" aria-label="Certificat de réussite">
        <div className="cert-border">
          <div className="cert-top">
            <span className="cert-logo">ok<b>.</b></span>
            <span className="cert-brand">Okours academy</span>
          </div>
          <p className="cert-kicker">Certificat de réussite</p>
          <p className="cert-small">Ce certificat est décerné à</p>
          <h1 className="cert-name">{c.learner_name}</h1>
          <p className="cert-small">pour avoir suivi et terminé avec succès la formation</p>
          <h2 className="cert-course">« {c.course_title} »</h2>
          <div className="cert-foot">
            <div><span className="cert-line" /><b>{c.trainer_name ?? "Okours academy"}</b><span>Formateur</span></div>
            <div className="cert-seal" aria-hidden="true"><span>OK</span></div>
            <div><span className="cert-line" /><b>{date}</b><span>Date de délivrance</span></div>
          </div>
          <p className="cert-verify">Code de vérification : <b>{c.code}</b> · Vérifiable sur {url ? new URL(url).host : "okours"}/certificat/{c.code}</p>
          <p className="cert-slogan">Apprends. Applique. Gagne.</p>
        </div>
      </article>
    </div>
  );
}
