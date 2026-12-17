import { currencyFor } from "./currency";

/**
 * Taux de change mis à jour automatiquement (une fois par jour).
 * Source par défaut : open.er-api.com (sans clé, mise à jour quotidienne, attribution requise).
 * Modifiable via OKOURS_FX_API_URL. Format attendu : { "rates": { "XOF": 600, ... } } avec USD comme base.
 * En cas d'échec, on renvoie null et l'affichage reste en dollars.
 */
const DEFAULT_FX_URL = "https://open.er-api.com/v6/latest/USD";

type FxResponse = { result?: string; rates?: Record<string, number> };

export async function getUsdRates(): Promise<Record<string, number> | null> {
  const url = process.env.OKOURS_FX_API_URL || DEFAULT_FX_URL;
  try {
    const res = await fetch(url, { next: { revalidate: 60 * 60 * 24 } });
    if (!res.ok) return null;
    const json = (await res.json()) as FxResponse;
    if (!json.rates) return null;
    return json.rates;
  } catch {
    return null;
  }
}

/** Convertit un montant en USD dans la devise du pays, ou renvoie null si aucun taux n'est disponible. */
export function convertFromUsd(
  amountUsd: number,
  countryCode: string | undefined,
  rates: Record<string, number> | null,
): { amount: number; currency: string } | null {
  const currency = currencyFor(countryCode);
  if (currency === "USD") return { amount: amountUsd, currency };
  const rate = rates?.[currency];
  if (!rate) return null;
  return { amount: Math.round(amountUsd * rate), currency };
}
