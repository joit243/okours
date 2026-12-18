import Link from "next/link";
import type { ReactNode } from "react";
import { BuyButton } from "@/components/BuyButton";
import { formatPrice, type Course } from "@/lib/data";

const tone: Record<string, string> = { Business: "t-business", "Création": "t-creation", "Tech & IA": "t-tech", Marketing: "t-marketing" };

const glyph: Record<string, ReactNode> = {
  Business: <path d="M5 9h14l-1 10H6L5 9zM9 9V7a3 3 0 0 1 6 0v2" />,
  "Création": <><rect x="4" y="6" width="16" height="12" rx="2" /><path d="M10 9.5l4.5 2.5-4.5 2.5z" /></>,
  "Tech & IA": <><rect x="7" y="7" width="10" height="10" rx="2" /><path d="M10 4v3M14 4v3M10 17v3M14 17v3M4 10h3M4 14h3M17 10h3M17 14h3" /></>,
  Marketing: <path d="M4 14V10l11-5v14L4 14zM15 9.5a3 3 0 0 1 0 5M7 14l1.5 5h3L10 14" />,
};

/** Fiche de cours : visuel par thème, niveau, nombre de leçons, formateur, prix. */
export function CourseCard({ c }: { c: Course }) {
  return (
    <article className="ck-card">
      <div className={`ck-thumb ${tone[c.category] ?? "t-business"}${c.cover ? " has-img" : ""}`}>
        {c.cover && <img src={c.cover} alt="" className="ck-img" />}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {glyph[c.category] ?? glyph.Business}
        </svg>
        <span className="ck-cat">{c.category}</span>
        {c.price === 0 && <span className="ck-free">Gratuit</span>}
      </div>
      <div className="ck-body">
        <div className="ck-meta"><span>{c.level}</span>{c.lessons > 0 && <span>{c.lessons} leçons</span>}</div>
        <h3>{/^[0-9a-f-]{36}$/i.test(c.id) ? <Link href={`/produit/${c.id}`} className="ck-title-link">{c.title}</Link> : c.title}</h3>
        <p className="ck-author"><span className="ck-avatar" aria-hidden="true">{c.author.split(" ").map((w) => w[0]).join("").slice(0, 2)}</span>{c.author}</p>
        <div className="ck-foot">
          <span className="ck-price">{formatPrice(c.price)}</span>
          <BuyButton id={c.id} title={c.title} free={c.price === 0} />
        </div>
      </div>
    </article>
  );
}
