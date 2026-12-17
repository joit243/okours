import Link from "next/link";
import { plans, SALES_COMMISSION_RATE } from "@/lib/plans";
import { formatMoney } from "@/lib/currency";
import { convertFromUsd, getUsdRates } from "@/lib/fx";
import { headers } from "next/headers";

// Le pays vient de l'en-tête fourni par l'hébergeur (x-vercel-ip-country, ou CF-IPCountry en Cloudflare).
export default async function Tarifs() {
  const h = await headers();
  const country = h.get("x-vercel-ip-country") ?? h.get("cf-ipcountry") ?? undefined;
  const rates = await getUsdRates();

  return (
    <>
      <header className="pg-hero"><span className="pg-kicker">Okours academy</span><h1>Tarifs</h1><p className="pg-lead">Abonnement mensuel. Okours prend {Math.round(SALES_COMMISSION_RATE * 100)} % de commission sur chaque vente.</p></header>
      <div className="grid">
        {plans.map((p) => {
          const local = convertFromUsd(p.monthlyPriceUsd, country, rates);
          return (
            <article className="card" key={p.id}>
              <h3>{p.name}</h3>
              <p className="muted">{p.summary}</p>
              <div>
                <p className="price">
                  {p.monthlyPriceUsd === 0 ? "Gratuit" : `${formatMoney(p.monthlyPriceUsd, "USD")} / mois`}
                </p>
                {local && local.currency !== "USD" && p.monthlyPriceUsd > 0 && (
                  <p className="muted" style={{ fontSize: 13 }}>≈ {formatMoney(local.amount, local.currency)} / mois</p>
                )}
              </div>
              <ul className="muted" style={{ paddingLeft: 18, margin: 0 }}>
                {p.features.map((f) => <li key={f}>{f}</li>)}
              </ul>
              {p.monthlyPriceUsd > 0 ? (
                <Link href={`/abonnement?plan=${p.id}`} className="btn primary" style={{ marginTop: "auto" }}>Choisir {p.name}</Link>
              ) : (
                <Link href="/connexion?mode=inscription" className="btn" style={{ marginTop: "auto" }}>Créer un compte gratuit</Link>
              )}
            </article>
          );
        })}
      </div>
      <p className="muted" style={{ fontSize: 12, marginTop: 18 }}>Taux de change : open.er-api.com. Mis à jour chaque jour.</p>
    </>
  );
}
